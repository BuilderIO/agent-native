import {
  AGENT_NATIVE_SUBMISSION_EXPIRES_AT_METADATA_KEY,
  parseAgentSuggestion,
  type AgentRunSnapshot,
} from "@agent-native/agentkit/protocol";

import type { ActionChatUIConfig } from "../action-ui.js";
import type { ArtifactReceipt } from "../artifacts/detect.js";
import {
  formatChatErrorText,
  normalizeChatError,
} from "../client/error-format.js";
import {
  isCredentialGapCodeAgentEvent,
  normalizeCodeAgentTranscript,
  type CodeAgentTranscriptEvent as CoreCodeAgentTranscriptEvent,
  type NormalizedCodeAgentStatusEvent,
  type NormalizedCodeAgentThinkingEvent,
  type NormalizedCodeAgentToolEvent,
  type NormalizedCodeAgentTranscriptItem,
} from "../code-agents/transcript-normalizer.js";
import type { AgentMcpAppPayload } from "../mcp-client/app-result.js";
import { stripAgentChatContextFromMessage } from "../shared/agent-chat-context.js";
import {
  RUN_NOT_STARTED_METADATA_KEY,
  type RefusedTurnRetryContext,
} from "../shared/agent-chat-run-not-started.js";
import { parseBase64DataUrl } from "../shared/data-url.js";
import { PRIVATE_SNAPSHOT_IDENTITY_FIELDS } from "../shared/private-snapshot.js";
import {
  toolInputFingerprint,
  toolInputsMatch,
} from "../shared/tool-inputs.js";
import {
  approvalKeyForHistory,
  approvalKeyForPrivateHistory,
} from "./approval-key.js";
import { isAgentInternalContinuationPrompt } from "./continuation-prompt.js";
import {
  BUILDER_GATEWAY_INTERNAL_ERROR_CODE,
  isRejectedRequestErrorCode,
} from "./engine/error-detail.js";
import {
  INTERRUPTED_TOOL_RESULT_MARKER as INTERRUPTED_TOOL_RESULT,
  stringifyToolUseInputForGateway,
} from "./engine/translate-anthropic.js";
import type {
  EngineContentPart,
  EngineMessage,
  EngineToolResultPart,
} from "./engine/types.js";
import { parseFollowUpSuggestions } from "./follow-up-suggestions.js";
import { resolvePrivateSafeError } from "./run-errors.js";
import type { ActiveRun } from "./run-manager.js";
import {
  AGENT_CALL_APPROVAL_WIDGET_KIND,
  ASSISTANT_RUN_DURATION_METADATA_KEY,
  isContinuationTerminalReason,
  isUnknownWriteCause,
} from "./types.js";
import type {
  AgentChatAttachment,
  AgentChatSteeredUserMessage,
  RunEvent,
  UnknownWriteCause,
} from "./types.js";

interface ContentPart {
  type: string;
  text?: string;
  omitFromModelHistory?: true;
  toolCallId?: string;
  toolName?: string;
  executionStepId?: string;
  inputFingerprint?: string;
  argsText?: string;
  args?: Record<string, unknown>;
  result?: string;
  isError?: boolean;
  approvalPause?: true;
  approvalAskId?: string;
  outcome?: "unknown";
  unknownCause?: UnknownWriteCause;
  completedSideEffect?: boolean;
  artifacts?: ArtifactReceipt[];
  mcpApp?: AgentMcpAppPayload;
  chatUI?: ActionChatUIConfig;
  chatUIResult?: unknown;
  structuredMeta?: Record<string, unknown>;
  omitFromPersistedHistory?: true;
  activity?: boolean;
  approval?: {
    approvalKey: string;
    label?: string;
    dismissed?: boolean;
    askId?: string;
    allowPersistentApproval?: false;
  };
}

interface BuildAssistantMessageOptions {
  suppressInternalContinuation?: boolean;
  preserveUnknownToolOutcomes?: boolean;
  turnId?: string;
  runDurationMs?: number | undefined;
  scope?: { type: string; id: string } | null | undefined;
}

type AssistantMessage = NonNullable<ReturnType<typeof buildAssistantMessage>>;
type UserMessage = ReturnType<typeof buildUserMessage>;

const INTERRUPTED_ACTIVITY_RESULT = "Stopped before this action started.";

const MAX_STORED_ATTACHMENT_CHARS = 60_000;

const INLINE_BASE64_MIN_CHARS = 64;
const BASE64_PAYLOAD_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const ATTACHMENT_PAYLOAD_FIELD =
  /^(?:base64|bytes|body|data|dataurl|image|payload)$/i;
const ATTACHMENT_REFERENCE_FIELD =
  /^(?:preview|referenceUrl|src|thumbnail|url)$/i;

function isDataUrlReference(value: unknown): value is string {
  return typeof value === "string" && /^\s*data:/i.test(value);
}

function isRawBase64Payload(value: string, allowShort = false): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= (allowShort ? 4 : INLINE_BASE64_MIN_CHARS) &&
    trimmed.length % 4 === 0 &&
    BASE64_PAYLOAD_RE.test(trimmed)
  );
}

function isByteArray(value: unknown): boolean {
  return (
    (Array.isArray(value) &&
      value.length > 0 &&
      value.every(
        (item) =>
          typeof item === "number" &&
          Number.isInteger(item) &&
          item >= 0 &&
          item <= 255,
      )) ||
    ((value instanceof Uint8Array || value instanceof Uint8ClampedArray) &&
      value.length > 0) ||
    (value instanceof ArrayBuffer && value.byteLength > 0)
  );
}

function isInlineAttachmentPayload(value: unknown): boolean {
  return (
    (typeof value === "string" &&
      (parseBase64DataUrl(value) !== null || isRawBase64Payload(value))) ||
    isByteArray(value)
  );
}

function isAttachmentCollectionField(fieldName: string): boolean {
  const normalized = fieldName.toLowerCase().replace(/[-_]/g, "");
  return (
    normalized.endsWith("attachment") ||
    normalized.endsWith("attachments") ||
    normalized === "files" ||
    normalized === "images"
  );
}

export function containsInlineAttachmentPayload(value: unknown): boolean {
  const seen = new WeakMap<object, Set<string>>();
  const visit = (
    entry: unknown,
    attachmentContext = false,
    fieldName?: string,
    shortImagePayload = false,
  ): boolean => {
    if (typeof entry === "string") {
      if (!attachmentContext) return false;
      if (ATTACHMENT_PAYLOAD_FIELD.test(fieldName ?? "")) {
        return (
          isInlineAttachmentPayload(entry) ||
          (shortImagePayload && isRawBase64Payload(entry, true))
        );
      }
      return (
        ATTACHMENT_REFERENCE_FIELD.test(fieldName ?? "") &&
        (isDataUrlReference(entry) ||
          isRawBase64Payload(entry, shortImagePayload))
      );
    }
    if (!entry || typeof entry !== "object") return false;
    const visitKey = `${attachmentContext}:${fieldName ?? ""}:${shortImagePayload}`;
    let visitedContexts = seen.get(entry);
    if (visitedContexts?.has(visitKey)) return false;
    if (!visitedContexts) {
      visitedContexts = new Set();
      seen.set(entry, visitedContexts);
    }
    visitedContexts.add(visitKey);
    if (Array.isArray(entry)) {
      if (
        attachmentContext &&
        ATTACHMENT_PAYLOAD_FIELD.test(fieldName ?? "") &&
        isInlineAttachmentPayload(entry)
      ) {
        return true;
      }
      return entry.some((item) =>
        visit(item, attachmentContext, fieldName, shortImagePayload),
      );
    }
    if (
      attachmentContext &&
      ATTACHMENT_PAYLOAD_FIELD.test(fieldName ?? "") &&
      isByteArray(entry)
    ) {
      return true;
    }

    const record = entry as Record<string, unknown>;
    const isAttachment =
      attachmentContext ||
      record.type === "image" ||
      record.type === "file" ||
      record.type === "document" ||
      [record.contentType, record.mediaType, record.mimeType].some(
        (mimeType) =>
          typeof mimeType === "string" && /^image\//i.test(mimeType),
      );
    const hasImagePayload =
      shortImagePayload ||
      record.type === "image" ||
      [record.contentType, record.mediaType, record.mimeType].some(
        (mimeType) =>
          typeof mimeType === "string" && /^image\//i.test(mimeType),
      );
    return Object.entries(record).some(([key, child]) =>
      visit(
        child,
        isAttachment || isAttachmentCollectionField(key),
        key,
        hasImagePayload,
      ),
    );
  };

  return visit(value);
}

/**
 * The last event a user's browser had shown when they pressed Stop, as their
 * Stop request reported it. A stopped reply keeps none of the prose streamed
 * after it, so a reload ends where the live view did. Tool calls and results
 * stay: their effects happened either way.
 */
export function userStopShownThroughSeq(
  events: Iterable<RunEvent>,
): number | undefined {
  for (const { event } of events) {
    if (
      event.type === "done" &&
      event.reason === "user" &&
      typeof event.shownThroughSeq === "number"
    ) {
      return event.shownThroughSeq;
    }
  }
  return undefined;
}

/** Prose a stopped reply leaves out because its user never saw it. */
export function isStreamedAfterStop(
  { seq, event }: RunEvent,
  shownThroughSeq: number | undefined,
): boolean {
  return (
    shownThroughSeq !== undefined &&
    seq > shownThroughSeq &&
    (event.type === "text" ||
      event.type === "thinking" ||
      event.type === "clear")
  );
}

function isInternalContinuationError(event: {
  error: string;
  errorCode?: string;
  recoverable?: boolean;
  providerRetryable?: boolean;
}): boolean {
  const code = String(event.errorCode ?? "").toLowerCase();
  const msg = event.error.toLowerCase();
  if (
    event.providerRetryable === false ||
    event.recoverable === false ||
    code === "builder_gateway_error" ||
    isRejectedRequestErrorCode(code)
  ) {
    return false;
  }
  return (
    event.recoverable === true ||
    code === "builder_gateway_timeout" ||
    code === "builder_gateway_stream_ended" ||
    code === "stale_run" ||
    code === "timeout" ||
    code === "timeout_error" ||
    code === "http_408" ||
    code === "http_429" ||
    code === "http_500" ||
    code === BUILDER_GATEWAY_INTERNAL_ERROR_CODE ||
    code === "http_502" ||
    code === "http_503" ||
    code === "http_504" ||
    code === "rate_limited" ||
    code === "too_many_concurrent_requests" ||
    code === "overloaded_error" ||
    msg.includes("timeout") ||
    msg.includes("gateway timeout") ||
    msg.includes("inactivity timeout") ||
    msg.includes("stream ended") ||
    msg.includes("stream closed") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("529")
  );
}

export function buildAssistantMessage(
  events: RunEvent[],
  runId?: string,
  options: BuildAssistantMessageOptions = {},
): {
  id: string;
  createdAt: Date;
  role: "assistant";
  content: ContentPart[];
  status:
    | { type: "complete"; reason: "stop" }
    | { type: "incomplete"; reason: "error" };
  metadata: Record<string, unknown>;
} | null {
  const content: ContentPart[] = [];
  const explicitUnknownOutcomes = new Set<ContentPart>();
  const approvalPauseCandidates = new Set<ContentPart>();
  let toolCallCounter = 0;
  let runError: {
    message: string;
    errorCode?: string;
    details?: string;
    recoverable?: boolean;
  } | null = null;
  let endedAtInternalContinuationBoundary = false;
  let userStoppedRun = false;
  let runDurationMs = options.runDurationMs;
  let privateTurn = false;

  // Content length at the last auto_continue; the separator belongs only to a
  // text delta that lands directly on that tail, not after reasoning or tools.
  let textBreakAt = -1;
  const appendText = (text: string, omitFromModelHistory = false) => {
    const last = content.at(-1);
    const sep =
      text &&
      last?.type === "text" &&
      last.text &&
      content.length === textBreakAt
        ? "\n\n"
        : "";
    if (text) textBreakAt = -1;
    if (
      last?.type === "text" &&
      (last.omitFromModelHistory === true) === omitFromModelHistory
    ) {
      last.text = (last.text ?? "") + sep + text;
    } else {
      content.push({
        type: "text",
        text: sep + text,
        ...(omitFromModelHistory ? { omitFromModelHistory: true } : {}),
      });
    }
  };

  const appendReasoning = (text: string) => {
    const last = content[content.length - 1];
    if (last && last.type === "reasoning") {
      last.text = (last.text ?? "") + text;
    } else {
      content.push({ type: "reasoning", text });
    }
  };

  let lastNonClearIndex = events.length - 1;
  while (
    lastNonClearIndex >= 0 &&
    events[lastNonClearIndex]?.event.type === "clear"
  ) {
    lastNonClearIndex -= 1;
  }
  const shownThroughSeq = userStopShownThroughSeq(events);

  for (const [index, runEvent] of events.entries()) {
    const { event } = runEvent;
    if (event.type === "done" && event.durationMs !== undefined) {
      runDurationMs = event.durationMs;
    }
    if (isStreamedAfterStop(runEvent, shownThroughSeq)) continue;
    if (event.omitFromPersistedHistory === true) privateTurn = true;
    if (event.type === "clear") {
      if (index > lastNonClearIndex) continue;
      clearAssistantDraftContent(content, event.allText === true);
      continue;
    }

    if (
      event.omitFromPersistedHistory === true &&
      event.type !== "tool_start" &&
      event.type !== "tool_done" &&
      event.type !== "approval_required" &&
      event.type !== "auto_continue" &&
      !(event.type === "error" && resolvePrivateSafeError(event.errorCode))
    ) {
      continue;
    }

    if (event.type === "text") {
      appendText(event.text, privateTurn);
      continue;
    }

    if (event.type === "thinking") {
      appendReasoning(event.text ?? "");
      continue;
    }

    if (event.type === "tool_start") {
      const explicitToolCallId = event.id?.trim();
      const executionStepId = event.executionStepId?.trim();
      const replayed = content.some((part) => {
        if (part.type !== "tool-call") return false;
        return (
          executionStepId !== undefined &&
          part.executionStepId === executionStepId
        );
      });
      if (replayed) continue;
      toolCallCounter += 1;
      const toolCallId =
        explicitToolCallId ||
        (runId ? `${runId}:tc_${toolCallCounter}` : `tc_${toolCallCounter}`);
      const args =
        event.omitFromPersistedHistory === true
          ? {}
          : replayedToolInput(event.input);
      content.push({
        type: "tool-call",
        toolCallId,
        toolName: event.tool ?? "unknown",
        argsText: JSON.stringify(args),
        args,
        ...(event.omitFromPersistedHistory !== true && executionStepId
          ? { executionStepId }
          : {}),
        ...(event.omitFromPersistedHistory !== true && event.inputFingerprint
          ? { inputFingerprint: event.inputFingerprint }
          : {}),
        ...(event.omitFromPersistedHistory === true
          ? { omitFromPersistedHistory: true }
          : {}),
      });
      continue;
    }

    if (event.type === "approval_required") {
      const matchingIndex = findApprovalToolCallIndex(
        content,
        event.tool ?? "unknown",
        event.toolCallId,
        event.input,
      );

      const part = content[matchingIndex];
      if (part?.type === "tool-call") {
        const historyKey =
          event.omitFromPersistedHistory === true
            ? approvalKeyForPrivateHistory(event.askId)
            : approvalKeyForHistory(event.approvalKey);
        if (historyKey) {
          part.approval = {
            approvalKey: historyKey,
            ...(event.omitFromPersistedHistory !== true && event.label
              ? { label: event.label }
              : {}),
            ...(event.askId ? { askId: event.askId } : {}),
            ...(event.allowPersistentApproval === false
              ? { allowPersistentApproval: false }
              : {}),
          };
        }
        approvalPauseCandidates.add(part);
      }
      continue;
    }

    if (event.type === "tool_done") {
      const eventToolCallId = event.id?.trim();
      let matchingIndex = -1;
      const executionStepId = event.executionStepId?.trim();
      const candidates = content.flatMap((part, index) => {
        if (
          part.type !== "tool-call" ||
          part.result !== undefined ||
          part.toolName !== (event.tool ?? "unknown")
        ) {
          return [];
        }
        if (executionStepId) {
          return part.executionStepId === executionStepId ? [index] : [];
        }
        if (
          event.inputFingerprint !== undefined &&
          part.inputFingerprint !== event.inputFingerprint
        ) {
          return [];
        }
        if (
          event.input !== undefined &&
          !toolInputsMatch(part.args, event.input)
        ) {
          return [];
        }
        return [index];
      });
      const legacyCandidates = executionStepId
        ? content.flatMap((part, index) => {
            if (
              part.type !== "tool-call" ||
              part.result !== undefined ||
              part.executionStepId !== undefined ||
              part.toolName !== (event.tool ?? "unknown") ||
              (event.inputFingerprint !== undefined &&
                part.inputFingerprint !== event.inputFingerprint) ||
              (event.input !== undefined &&
                !toolInputsMatch(part.args, event.input))
            ) {
              return [];
            }
            return [index];
          })
        : candidates;
      const candidateMatches =
        candidates.length > 0
          ? candidates
          : executionStepId && legacyCandidates.length !== 1
            ? []
            : legacyCandidates;
      const idCandidates =
        eventToolCallId === undefined
          ? candidateMatches
          : candidateMatches.filter(
              (index) =>
                content[index]?.type === "tool-call" &&
                content[index]?.toolCallId === eventToolCallId,
            );
      const matchingCandidates =
        idCandidates.length > 0 || eventToolCallId === undefined
          ? idCandidates
          : candidateMatches;
      if (matchingCandidates.length === 1) {
        // Legacy results lack occurrence identity, so attach only a unique pending match.
        matchingIndex = matchingCandidates[0]!;
      }

      const part = content[matchingIndex];
      if (part?.type === "tool-call") {
        if (event.replayed === true && !executionStepId) {
          const earlierDuplicate = content.findIndex(
            (candidate, index) =>
              index !== matchingIndex &&
              candidate.type === "tool-call" &&
              candidate.result !== undefined &&
              candidate.toolCallId === part.toolCallId &&
              candidate.toolName === part.toolName &&
              (event.inputFingerprint !== undefined
                ? candidate.inputFingerprint === event.inputFingerprint
                : event.input === undefined ||
                  toolInputsMatch(candidate.args, event.input)),
          );
          if (earlierDuplicate >= 0) {
            content.splice(matchingIndex, 1);
            approvalPauseCandidates.delete(part);
            continue;
          }
        }
        const privatePart =
          event.omitFromPersistedHistory === true ||
          part.omitFromPersistedHistory === true;
        if (privatePart) {
          part.args = {};
          part.argsText = "{}";
          delete part.executionStepId;
          delete part.inputFingerprint;
        } else {
          if (executionStepId) part.executionStepId = executionStepId;
          if (event.inputFingerprint) {
            part.inputFingerprint = event.inputFingerprint;
          }
        }
        part.result = privatePart
          ? "[Private content omitted]"
          : ((event.result as string | null | undefined) ?? "");
        if (privatePart) {
          part.omitFromPersistedHistory = true;
        }
        // Older journals have approval_required but no pause marker on tool_done.
        const inferredLegacyPause =
          event.approvalPause === undefined &&
          approvalPauseCandidates.has(part);
        if (event.approvalPause === true || inferredLegacyPause) {
          part.approvalPause = true;
        } else {
          delete part.approvalPause;
          delete part.approval;
        }
        approvalPauseCandidates.delete(part);
        if (event.isError !== undefined) part.isError = event.isError;
        if (event.outcomeUnknown === true) {
          part.outcome = "unknown";
          explicitUnknownOutcomes.add(part);
          if (isUnknownWriteCause(event.unknownCause)) {
            part.unknownCause = event.unknownCause;
          }
        }
        if (event.completedSideEffect !== undefined) {
          part.completedSideEffect = event.completedSideEffect;
        }
        if (!privatePart) {
          if (event.artifacts !== undefined) part.artifacts = event.artifacts;
          if (event.mcpApp) part.mcpApp = event.mcpApp;
          if (event.chatUI) part.chatUI = event.chatUI;
          if (event.credentialSources) {
            part.structuredMeta = {
              ...part.structuredMeta,
              credentialSources: event.credentialSources,
            };
          }
          if (event.chatUI && event.chatUIResult !== undefined) {
            part.chatUIResult = event.chatUIResult;
          }
        }
      }
      continue;
    }

    if (event.type === "loop_limit") {
      if (options.suppressInternalContinuation) {
        endedAtInternalContinuationBoundary = true;
      }
      continue;
    }

    if (event.type === "auto_continue") {
      textBreakAt = content.length;
      if (options.suppressInternalContinuation) {
        endedAtInternalContinuationBoundary = true;
      }
      continue;
    }

    if (event.type === "error") {
      if (
        options.suppressInternalContinuation &&
        isInternalContinuationError(event)
      ) {
        endedAtInternalContinuationBoundary = true;
        continue;
      }
      if (event.errorCode === "run_timeout" && event.recoverable) {
        continue;
      }
      const isPrivateError = event.omitFromPersistedHistory === true;
      const safePrivateError = isPrivateError
        ? resolvePrivateSafeError(event.errorCode)
        : null;
      const effectiveErrorText = isPrivateError
        ? (safePrivateError?.message ?? "Private content omitted")
        : event.error;
      const effectiveErrorCode = isPrivateError
        ? safePrivateError?.errorCode
        : event.errorCode;
      const effectiveDetails = isPrivateError ? undefined : event.details;
      const normalized = normalizeChatError(
        effectiveErrorText,
        effectiveErrorCode,
      );
      runError = {
        message: normalized.message,
        ...(effectiveErrorCode ? { errorCode: effectiveErrorCode } : {}),
        ...((effectiveDetails ?? normalized.details)
          ? { details: effectiveDetails ?? normalized.details }
          : {}),
        ...(event.recoverable ? { recoverable: event.recoverable } : {}),
      };
      const missingProvider =
        effectiveErrorCode === "missing_api_key" ||
        effectiveErrorCode === "missing_credentials" ||
        /no llm provider(?: key)? (?:is connected|was found)/i.test(
          `${effectiveErrorText}\n${normalized.message}`,
        );
      if (!missingProvider) {
        appendText(
          `${content.length > 0 ? "\n\n" : ""}${formatChatErrorText(effectiveErrorText, isPrivateError ? undefined : event.upgradeUrl, effectiveErrorCode)}`,
        );
      }
      continue;
    }

    if (event.type === "done") {
      userStoppedRun ||= event.reason === "user";
      continue;
    }

    // missing_api_key — terminal signal, not content
  }

  if (content.length === 0) return null;

  const continued = endedAtInternalContinuationBoundary;
  if (userStoppedRun || !continued) {
    settleInterruptedToolCalls(
      content.filter((part) => !explicitUnknownOutcomes.has(part)),
      userStoppedRun && !options.preserveUnknownToolOutcomes,
    );
  }

  const custom: Record<string, unknown> = {};
  if (options.turnId) custom.turnId = options.turnId;
  if (options.scope?.type && options.scope.id) {
    custom.chatScope = {
      type: options.scope.type,
      id: options.scope.id,
    };
  }
  if (runId) custom.foldedRunIds = [runId];
  if (
    typeof runDurationMs === "number" &&
    Number.isFinite(runDurationMs) &&
    runDurationMs >= 0
  ) {
    custom[ASSISTANT_RUN_DURATION_METADATA_KEY] = runDurationMs;
  }
  if (continued) custom.continued = true;
  if (userStoppedRun) custom.userStopped = true;
  if (runError && !userStoppedRun) {
    custom.runError = {
      ...runError,
      ...(runId ? { runId } : {}),
    };
  }

  const metadata: Record<string, unknown> = {};
  if (runId) metadata.runId = runId;
  if (Object.keys(custom).length > 0) metadata.custom = custom;

  return {
    id: `server-${runId ?? Date.now()}`,
    createdAt: new Date(),
    role: "assistant",
    content,
    status: userStoppedRun
      ? { type: "complete" as const, reason: "stop" as const }
      : runError
        ? { type: "incomplete" as const, reason: "error" as const }
        : { type: "complete" as const, reason: "stop" as const },
    metadata,
  };
}

export interface SteeredRunSegment {
  user: UserMessage;
  /** The message as the run received it, attachments included. */
  delivered: AgentChatSteeredUserMessage;
  assistant: AssistantMessage | null;
}

/**
 * A run's reply split at each message the user sent into it with Send now:
 * the reply before the first one, then each delivered message with the reply
 * written after it. A run without one is exactly `buildAssistantMessage`.
 */
export function buildAssistantTurnSegments(
  runEvents: RunEvent[],
  runId?: string,
  options: BuildAssistantMessageOptions = {},
): { assistant: AssistantMessage | null; steered: SteeredRunSegment[] } {
  const shownThroughSeq = userStopShownThroughSeq(runEvents);
  const events =
    shownThroughSeq === undefined
      ? runEvents
      : runEvents.filter(
          (entry) => !isStreamedAfterStop(entry, shownThroughSeq),
        );
  const boundaries = events.flatMap((entry, index) =>
    entry.event.type === "user_message" ? [{ index, event: entry.event }] : [],
  );
  if (boundaries.length === 0) {
    return {
      assistant: buildAssistantMessage(events, runId, options),
      steered: [],
    };
  }
  const { runDurationMs, ...segmentOptions } = options;
  const steered: SteeredRunSegment[] = [];
  for (const [position, { index: boundary, event }] of boundaries.entries()) {
    const end = boundaries[position + 1]?.index ?? events.length;
    const last = position === boundaries.length - 1;
    const assistant = buildAssistantMessage(
      events.slice(boundary + 1, end),
      runId,
      last ? options : segmentOptions,
    );
    steered.push({
      user: buildSteeredUserMessage(event.message, runId),
      delivered: event.message,
      assistant: assistant
        ? { ...assistant, id: event.continuationMessageId }
        : null,
    });
  }
  return {
    assistant: buildAssistantMessage(
      events.slice(0, boundaries[0]?.index),
      runId,
      runDurationMs === undefined ? options : segmentOptions,
    ),
    steered,
  };
}

/** The id a run writes its output under after delivering `messageId`. */
export function steeredContinuationMessageId(
  runId: string,
  messageId: string,
): string {
  return `server-${runId}:after:${messageId}`;
}

export function buildSteeredUserMessage(
  message: AgentChatSteeredUserMessage,
  runId: string | undefined,
): UserMessage {
  const attachments = buildStoredAttachments(message.attachments, runId);
  const createdAt = new Date(message.createdAt);
  return {
    id: message.id,
    createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
    role: "user",
    content: [{ type: "text", text: message.text }],
    ...(attachments.length > 0 ? { attachments } : {}),
    // No submittedRunId: this message did not start a run, and a second
    // prompt claiming one would hide the run's real prompt.
    metadata: {
      custom: {
        agentNativeQueuedMessageId: message.id,
        ...(runId ? { deliveredInRunId: runId } : {}),
      },
    },
  };
}

function clearAssistantDraftContent(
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
      const isEphemeral =
        part.activity === true ||
        part.argsText === "" ||
        Object.keys(part.args ?? {}).length === 0;
      if (isEphemeral) content.splice(index, 1);
    }
  }
}

function getStoredMessage(entry: any): any {
  return entry?.message ?? entry;
}

function getStoredParentId(entry: any): string | null | undefined {
  return typeof entry?.parentId === "string" || entry?.parentId === null
    ? entry.parentId
    : undefined;
}

function getStoredRunConfig(entry: any): any {
  return entry && typeof entry === "object" && "runConfig" in entry
    ? entry.runConfig
    : undefined;
}

function messageId(message: any): string | undefined {
  return typeof message?.id === "string" && message.id ? message.id : undefined;
}

function messageCreatedAtMs(message: any): number | null {
  const value = message?.createdAt;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim()) {
    const time = Date.parse(value);
    return Number.isFinite(time) ? time : null;
  }
  return null;
}

/** The run that ended each assistant reply saved in a thread. */
export function savedReplyRunIds(repo: object): string[] {
  const entries: unknown[] =
    "messages" in repo && Array.isArray(repo.messages) ? repo.messages : [];
  return entries.flatMap((entry) => {
    const message = getStoredMessage(entry);
    const runId = message?.role === "assistant" && message.metadata?.runId;
    return typeof runId === "string" && runId ? [runId] : [];
  });
}

function getMessageRunId(message: any): string | undefined {
  const meta = message?.metadata;
  const direct = meta?.runId;
  const custom = meta?.custom?.runId;
  const errorRun = meta?.custom?.runError?.runId ?? meta?.runError?.runId;
  if (typeof direct === "string") return direct;
  if (typeof custom === "string") return custom;
  if (typeof errorRun === "string") return errorRun;
  return undefined;
}

function messageContentIsEmpty(content: unknown): boolean {
  if (typeof content === "string") return content.trim().length === 0;
  if (Array.isArray(content)) {
    return !content.some((part: any) => {
      if (!part || typeof part !== "object") return false;
      if (part.type === "text") {
        return typeof part.text === "string" && part.text.trim().length > 0;
      }
      return true;
    });
  }
  return content == null;
}

function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter(
      (part: any) => part?.type === "text" && typeof part.text === "string",
    )
    .map((part: any) => part.text)
    .join("");
}

function settleInterruptedToolCalls(
  content: ContentPart[],
  userStopped = false,
): void {
  for (const part of content) {
    const clearsSyntheticInterruption =
      userStopped &&
      part.type === "tool-call" &&
      part.outcome === "unknown" &&
      (part.result === INTERRUPTED_TOOL_RESULT ||
        part.result === INTERRUPTED_ACTIVITY_RESULT);
    if (
      part.type === "tool-call" &&
      (part.result === undefined || clearsSyntheticInterruption)
    ) {
      if (userStopped) {
        part.result = "";
        delete part.outcome;
      } else {
        part.result = INTERRUPTED_TOOL_RESULT;
        part.outcome = "unknown";
      }
    }
  }
}

function isTerminalAssistantStatus(status: unknown): boolean {
  const type = (status as { type?: unknown } | undefined)?.type;
  return type === "complete" || type === "incomplete";
}

function normalizeAttachmentIdentity(attachments: unknown): unknown {
  if (!Array.isArray(attachments) || attachments.length === 0) return undefined;
  return attachments.map((att: any) => ({
    type: att?.type,
    name: att?.name,
    contentType: att?.contentType,
  }));
}

function findApprovalToolCallIndex(
  content: ContentPart[],
  toolName: string,
  toolCallId?: string,
  approvalInput?: unknown,
): number {
  if (toolCallId) {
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

    const readerLocalCandidates: number[] = [];
    for (let i = 0; i < content.length; i += 1) {
      const part = content[i];
      if (
        part.type === "tool-call" &&
        part.toolName === toolName &&
        part.result === undefined &&
        typeof part.toolCallId === "string" &&
        /(?:^|:)tc_\d+$/.test(part.toolCallId) &&
        toolInputsMatch(part.args, approvalInput)
      ) {
        readerLocalCandidates.push(i);
      }
    }
    return readerLocalCandidates.length === 1 ? readerLocalCandidates[0]! : -1;
  }

  const matchingInputCandidates: number[] = [];
  for (let i = 0; i < content.length; i += 1) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.toolName === toolName &&
      part.result === undefined &&
      toolInputsMatch(part.args, approvalInput)
    ) {
      matchingInputCandidates.push(i);
    }
  }
  return matchingInputCandidates.length === 1
    ? matchingInputCandidates[0]!
    : -1;
}

function normalizeContentForFingerprint(content: unknown): unknown {
  if (!Array.isArray(content)) return content;
  return content.map((part: any) =>
    part && typeof part === "object" && part.type === "tool-call"
      ? { ...part, toolCallId: undefined }
      : part,
  );
}

interface MessageIdentityKeySet {
  strong: string[];
  fingerprint: string[];
}

function messageIdentityKeySet(
  message: any,
  eventRunIds?: Map<string, string>,
): MessageIdentityKeySet {
  const strong: string[] = [];
  if (typeof message?.id === "string" && message.id) {
    strong.push(`id:${message.id}`);
  }
  const runId =
    getMessageRunId(message) ??
    (typeof message?.id === "string"
      ? eventRunIds?.get(message.id)
      : undefined);
  if (runId) strong.push(`run:${runId}`);
  const turnId = turnIdOf(message);
  if (turnId) strong.push(`turn:${turnId}`);

  const fingerprint: string[] = [];
  try {
    fingerprint.push(
      `fingerprint:${JSON.stringify({
        role: message?.role,
        content: normalizeContentForFingerprint(message?.content),
        attachments: normalizeAttachmentIdentity(message?.attachments),
      })}`,
    );
  } catch {
    // Best effort. id/runId usually exist for persisted assistant-ui rows.
  }
  if (message?.role === "user") {
    try {
      fingerprint.push(
        `user-fingerprint:${JSON.stringify({
          role: message.role,
          content: normalizeContentForFingerprint(message.content),
          attachments: normalizeAttachmentIdentity(message.attachments),
        })}`,
      );
    } catch {
      // Same best-effort behavior as the full fingerprint.
    }
  }
  return { strong, fingerprint };
}

function messageIdentityKeys(message: any): string[] {
  const { strong, fingerprint } = messageIdentityKeySet(message);
  return [...strong, ...fingerprint];
}

function messagesMatch(a: any, b: any): boolean {
  const bKeys = new Set(messageIdentityKeys(b));
  return messageIdentityKeys(a).some((key) => bKeys.has(key));
}

function keySetsOverlap(a: string[], b: Set<string>): boolean {
  return a.some((key) => b.has(key));
}

function findRankedIdentityMatch(
  existingKeys: MessageIdentityKeySet,
  incomingKeySets: MessageIdentityKeySet[],
  usedIncoming: Set<number>,
  existingIndex: number,
): number {
  const strongCandidates: number[] = [];
  const fingerprintCandidates: number[] = [];
  for (let i = 0; i < incomingKeySets.length; i++) {
    if (usedIncoming.has(i)) continue;
    const keys = incomingKeySets[i]!;
    if (keySetsOverlap(existingKeys.strong, new Set(keys.strong))) {
      strongCandidates.push(i);
    } else if (
      keySetsOverlap(existingKeys.fingerprint, new Set(keys.fingerprint))
    ) {
      fingerprintCandidates.push(i);
    }
  }
  const candidates =
    strongCandidates.length > 0 ? strongCandidates : fingerprintCandidates;
  if (candidates.length === 0) return -1;
  return candidates.reduce((closest, index) =>
    Math.abs(index - existingIndex) < Math.abs(closest - existingIndex)
      ? index
      : closest,
  );
}

function preserveAssistantRunDuration(chosenEntry: any, otherEntry: any): any {
  const chosen = getStoredMessage(chosenEntry);
  const other = getStoredMessage(otherEntry);
  if (chosen?.role !== "assistant" || other?.role !== "assistant") {
    return chosenEntry;
  }

  const chosenCustom =
    chosen.metadata?.custom && typeof chosen.metadata.custom === "object"
      ? (chosen.metadata.custom as Record<string, unknown>)
      : {};
  if (assistantRunDurationMs(chosenCustom) != null) return chosenEntry;

  const otherCustom =
    other.metadata?.custom && typeof other.metadata.custom === "object"
      ? (other.metadata.custom as Record<string, unknown>)
      : {};
  const durationMs = assistantRunDurationMs(otherCustom);
  if (durationMs == null) return chosenEntry;

  const nextMessage = {
    ...chosen,
    metadata: {
      ...chosen.metadata,
      custom: {
        ...chosenCustom,
        [ASSISTANT_RUN_DURATION_METADATA_KEY]: durationMs,
      },
    },
  };
  return chosenEntry?.message === undefined
    ? nextMessage
    : { ...chosenEntry, message: nextMessage };
}

function chooseMergedMessageEntry(existingEntry: any, incomingEntry: any): any {
  const existing = getStoredMessage(existingEntry);
  const incoming = getStoredMessage(incomingEntry);
  if (existing?.role === "user" && incoming?.role === "user") {
    const custom = existing.metadata?.custom;
    if (custom?.submittedRunId) {
      const message = {
        ...incoming,
        metadata: {
          ...existing.metadata,
          ...incoming.metadata,
          custom: {
            ...custom,
            ...incoming.metadata?.custom,
            submittedRunId: custom.submittedRunId,
            ...(custom.submittedTurnId
              ? { submittedTurnId: custom.submittedTurnId }
              : {}),
          },
        },
      };
      return incomingEntry?.message === undefined
        ? message
        : { ...incomingEntry, message };
    }
  }
  const existingTurn = turnIdOf(existing);
  const incomingTurn = turnIdOf(incoming);
  if (
    existing?.role === "assistant" &&
    incoming?.role === "assistant" &&
    existingTurn &&
    existingTurn === incomingTurn
  ) {
    const existingWeight = assistantContentWeight(existing.content);
    const incomingWeight = assistantContentWeight(incoming.content);
    const chosen =
      existingWeight > incomingWeight
        ? existingEntry
        : incomingWeight > existingWeight
          ? incomingEntry
          : isTerminalAssistantStatus(existing?.status) &&
              !isTerminalAssistantStatus(incoming?.status)
            ? existingEntry
            : incomingEntry;
    return preserveAssistantRunDuration(
      chosen,
      chosen === existingEntry ? incomingEntry : existingEntry,
    );
  }
  if (
    existing?.role === "assistant" &&
    incoming?.role === "assistant" &&
    isTerminalAssistantStatus(existing?.status) &&
    !isTerminalAssistantStatus(incoming?.status)
  ) {
    return preserveAssistantRunDuration(existingEntry, incomingEntry);
  }
  return preserveAssistantRunDuration(incomingEntry, existingEntry);
}

function normalizeMessageEntry(
  entry: any,
  parentId: string | null,
): { message: any; parentId: string | null; runConfig?: any } | null {
  const message = getStoredMessage(entry);
  if (!messageId(message)) return null;
  const normalizedMessage = normalizeAssistantToolCallIds(message);
  const runConfig = getStoredRunConfig(entry);
  return {
    message: normalizedMessage,
    parentId,
    ...(runConfig !== undefined ? { runConfig } : {}),
  };
}

function uniqueToolCallId(toolCallId: string, seen: Set<string>): string {
  if (!seen.has(toolCallId)) return toolCallId;
  let suffix = 2;
  let candidate = `${toolCallId}__dedup_${suffix}`;
  while (seen.has(candidate)) {
    suffix += 1;
    candidate = `${toolCallId}__dedup_${suffix}`;
  }
  return candidate;
}

function normalizeAssistantToolCallIds(message: any): any {
  if (message?.role !== "assistant" || !Array.isArray(message.content)) {
    return message;
  }

  const seen = new Set<string>();
  let changed = false;
  const content = message.content.map((part: any) => {
    if (
      part?.type !== "tool-call" ||
      typeof part.toolCallId !== "string" ||
      part.toolCallId.length === 0
    ) {
      return part;
    }

    const nextToolCallId = uniqueToolCallId(part.toolCallId, seen);
    seen.add(nextToolCallId);
    if (nextToolCallId === part.toolCallId) return part;
    changed = true;
    return { ...part, toolCallId: nextToolCallId };
  });

  return changed ? { ...message, content } : message;
}

export function normalizeThreadRepository(repo: any): any {
  const normalized = repo && typeof repo === "object" ? { ...repo } : {};
  const sourceMessages: any[] = Array.isArray(repo?.messages)
    ? repo.messages
    : [];
  const firstIndexById = new Map<string, number>();
  const lastEntryById = new Map<string, any>();
  sourceMessages.forEach((entry, index) => {
    const id = messageId(getStoredMessage(entry));
    if (!id) return;
    if (!firstIndexById.has(id)) firstIndexById.set(id, index);
    lastEntryById.set(id, entry);
  });
  const uniqueSourceMessages = sourceMessages
    .filter((entry, index) => {
      const id = messageId(getStoredMessage(entry));
      return id && firstIndexById.get(id) === index;
    })
    .map((entry) => {
      const id = messageId(getStoredMessage(entry));
      return (id && lastEntryById.get(id)) || entry;
    });
  const messages: Array<{
    message: any;
    parentId: string | null;
    runConfig?: any;
  }> = [];
  const seenIds = new Set<string>();
  let previousId: string | null = null;

  for (const entry of uniqueSourceMessages) {
    const message = getStoredMessage(entry);
    const id = messageId(message);
    if (!id) continue;

    const requestedParentId = getStoredParentId(entry);
    const parentId =
      requestedParentId === null
        ? null
        : requestedParentId && seenIds.has(requestedParentId)
          ? requestedParentId
          : previousId;

    const normalizedEntry = normalizeMessageEntry(entry, parentId);
    if (!normalizedEntry) continue;

    messages.push(normalizedEntry);
    seenIds.add(id);
    previousId = id;
  }

  normalized.messages = messages;
  const headId = typeof repo?.headId === "string" ? repo.headId : undefined;
  normalized.headId =
    headId && seenIds.has(headId) ? headId : (previousId ?? null);
  return normalized;
}

const MAX_REPLAYED_TOOL_RESULT_CHARS = 12_000;
const MAX_REPLAYED_TOOL_PAYLOAD_CHARS = 64_000;
const ELIDED_TOOL_DETAIL_NOTE =
  "[Tool calls from this turn were elided from replayed history to fit the context. Re-read the current state with tools if their detail matters.]";

function replayedToolResultContent(result: unknown): string {
  const body =
    typeof result === "string"
      ? result
      : result === undefined || result === null
        ? ""
        : (() => {
            try {
              return JSON.stringify(result) ?? "";
            } catch {
              return String(result);
            }
          })();
  if (body.length <= MAX_REPLAYED_TOOL_RESULT_CHARS) return body;
  const omitted = body.length - MAX_REPLAYED_TOOL_RESULT_CHARS;
  return `${body.slice(0, MAX_REPLAYED_TOOL_RESULT_CHARS)}\n\n[Tool result truncated after ${MAX_REPLAYED_TOOL_RESULT_CHARS.toLocaleString()} characters; ${omitted.toLocaleString()} omitted from replayed history. Re-read the current state with tools if the exact content matters.]`;
}

function hasIntegrationReplayPolicy(message: any): boolean {
  const metadata = message?.metadata;
  if (!metadata || typeof metadata !== "object") return false;
  return (
    metadata.integrationDelivery !== undefined ||
    metadata.integrationDeliveryAttempted === true ||
    Array.isArray(metadata.integrationArtifacts)
  );
}

function replayableToolCalls(message: any): any[] {
  const content = Array.isArray(message?.content) ? message.content : [];
  return content.filter(
    (part: any) =>
      part?.type === "tool-call" &&
      typeof part.toolCallId === "string" &&
      part.toolCallId.trim() &&
      typeof part.toolName === "string" &&
      part.toolName.trim(),
  );
}

function replayedToolInput(input: unknown): Record<string, unknown> {
  return input && typeof input === "object" && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : { rawInput: input };
}

function replayedToolResult(part: {
  result?: unknown;
  outcome?: unknown;
  unknownCause?: unknown;
}): Pick<EngineToolResultPart, "content" | "outcome" | "unknownCause"> {
  const unknown = part.outcome === "unknown" || part.result === undefined;
  const result =
    part.result === undefined ? INTERRUPTED_TOOL_RESULT : part.result;
  return {
    content: replayedToolResultContent(
      unknown ? { outcome: "unknown", result } : result,
    ),
    ...(unknown ? { outcome: "unknown" as const } : {}),
    // A part whose result never came was interrupted, whatever it recorded.
    ...(unknown &&
    part.result !== undefined &&
    isUnknownWriteCause(part.unknownCause)
      ? { unknownCause: part.unknownCause }
      : {}),
  };
}

function replayedToolPayloadCost(message: any): number {
  let cost = 0;
  for (const part of replayableToolCalls(message)) {
    cost += stringifyToolUseInputForGateway(
      replayedToolInput(part.args),
    ).length;
    cost += replayedToolResult(part).content.length;
  }
  return cost;
}

function assistantReplayContent(
  message: any,
  text: string,
): { assistant: EngineContentPart[]; results: EngineContentPart[] } {
  const assistant: EngineContentPart[] = [];
  const results: EngineContentPart[] = [];
  if (text.trim()) assistant.push({ type: "text", text });
  const content = Array.isArray(message?.content) ? message.content : [];
  for (const part of content) {
    if (part?.type !== "tool-call") continue;
    const id =
      typeof part.toolCallId === "string" ? part.toolCallId.trim() : "";
    const name = typeof part.toolName === "string" ? part.toolName.trim() : "";
    if (!id || !name) continue;
    const input = replayedToolInput(part.args);
    assistant.push({
      type: "tool-call",
      id,
      name,
      input,
      ...(typeof part.executionStepId === "string"
        ? { executionStepId: part.executionStepId }
        : {}),
      ...(typeof part.inputFingerprint === "string"
        ? { inputFingerprint: part.inputFingerprint }
        : {}),
      ...(part.omitFromPersistedHistory === true
        ? { omitFromPersistedHistory: true as const }
        : {}),
    });
    const result = replayedToolResult(part);
    results.push({
      type: "tool-result",
      toolCallId: id,
      toolName: name,
      toolInput: stringifyToolUseInputForGateway(input),
      ...result,
      ...(typeof part.executionStepId === "string"
        ? { executionStepId: part.executionStepId }
        : {}),
      ...(typeof part.inputFingerprint === "string"
        ? { inputFingerprint: part.inputFingerprint }
        : {}),
      ...(part.approvalPause === true ? { approvalPause: true } : {}),
      ...(typeof part.approval?.askId === "string"
        ? { approvalAskId: part.approval.askId }
        : typeof part.approvalAskId === "string"
          ? { approvalAskId: part.approvalAskId }
          : {}),
      ...(part.isError === true || result.outcome === "unknown"
        ? { isError: true }
        : {}),
      ...(part.omitFromPersistedHistory === true
        ? { omitFromPersistedHistory: true as const }
        : {}),
    });
  }
  return { assistant, results };
}

export interface ThreadDataToEngineMessagesOptions {
  includeToolCalls?: boolean;
  excludeSubmittedTurnId?: string;
}

export function threadDataToEngineMessages(
  threadData: unknown,
  options: ThreadDataToEngineMessagesOptions = {},
): EngineMessage[] {
  const messages: EngineMessage[] = [];
  if (!threadData) return messages;
  let data: any;
  try {
    data = typeof threadData === "string" ? JSON.parse(threadData) : threadData;
  } catch {
    return messages;
  }
  if (!Array.isArray(data?.messages)) return messages;

  const entries: any[] = data.messages;
  const replaysTools = (m: any) =>
    options.includeToolCalls === true &&
    m?.role === "assistant" &&
    !hasIntegrationReplayPolicy(m);

  const toolPayloadAllowed = new Set<number>();
  if (options.includeToolCalls) {
    let spent = 0;
    for (let i = entries.length - 1; i >= 0; i--) {
      const m = entries[i]?.message ?? entries[i];
      if (!replaysTools(m)) continue;
      const cost = replayedToolPayloadCost(m);
      if (cost === 0) continue;
      if (spent + cost > MAX_REPLAYED_TOOL_PAYLOAD_CHARS) continue;
      spent += cost;
      toolPayloadAllowed.add(i);
    }
  }

  for (const [index, entry] of entries.entries()) {
    const m = entry?.message ?? entry;
    if (!m || (m.role !== "user" && m.role !== "assistant")) continue;
    if (
      m.role === "user" &&
      options.excludeSubmittedTurnId &&
      m.metadata?.custom?.submittedTurnId === options.excludeSubmittedTurnId
    )
      continue;
    if (m.omitFromPersistedHistory === true) {
      messages.push({
        role: m.role,
        content: [
          {
            type: "text",
            text: "[Private content omitted]",
            omitFromPersistedHistory: true,
          },
        ],
      });
      continue;
    }
    const text = threadMessageTextForEngine(m);
    if (replaysTools(m)) {
      if (toolPayloadAllowed.has(index)) {
        const { assistant, results } = assistantReplayContent(m, text);
        if (assistant.length === 0) continue;
        messages.push({ role: "assistant", content: assistant });
        if (results.length > 0) {
          messages.push({ role: "user", content: results });
        }
        continue;
      }
      const elided = replayableToolCalls(m).length > 0;
      const prose = elided
        ? `${text.trim() ? `${text.trim()}\n\n` : ""}${ELIDED_TOOL_DETAIL_NOTE}`
        : text;
      if (!prose.trim()) continue;
      messages.push({
        role: "assistant",
        content: [{ type: "text", text: prose }],
      });
      continue;
    }
    if (!text.trim()) continue;
    messages.push({ role: m.role, content: [{ type: "text", text }] });
  }
  return messages;
}

const MAX_RECOVERED_HISTORY_MESSAGES = 12;
const MAX_RECOVERED_HISTORY_CHARS = 32_000;

function engineMessageTextLength(message: EngineMessage): number {
  return message.content.reduce(
    (total, part) =>
      total + (part.type === "text" ? (part.text?.length ?? 0) : 0),
    0,
  );
}

function boundedHistoryWindow(
  messages: EngineMessage[],
  limits?: { maxMessages?: number; maxChars?: number },
): EngineMessage[] {
  const maxMessages = limits?.maxMessages ?? MAX_RECOVERED_HISTORY_MESSAGES;
  const maxChars = limits?.maxChars ?? MAX_RECOVERED_HISTORY_CHARS;
  const window = messages.slice(-maxMessages);
  let total = window.reduce(
    (sum, message) => sum + engineMessageTextLength(message),
    0,
  );
  while (window.length > 1 && total > maxChars) {
    total -= engineMessageTextLength(window.shift()!);
  }
  // Providers reject a tool result whose call was cut from the window.
  while (window[0]?.content.some((part) => part.type === "tool-result")) {
    window.shift();
  }
  return window;
}

export function recoverThreadHistoryForRequest(
  threadData: string | Record<string, unknown> | null | undefined,
  limits?: {
    maxMessages?: number;
    maxChars?: number;
    excludeSubmittedTurnId?: string;
  },
): EngineMessage[] {
  return boundedHistoryWindow(
    threadDataToEngineMessages(threadData, limits),
    limits,
  );
}

/**
 * History for resuming a stopped turn: earlier turns get the recovery window,
 * while the turn itself, from its last user message on, stays whole so every
 * finished tool call keeps its result. Without a user message, the turn's
 * prompt is not in the thread: `foundTurnPrompt` is false and every message is
 * returned unbounded.
 */
export function resumeThreadHistoryForRequest(
  threadData: string | Record<string, unknown> | null | undefined,
): { messages: EngineMessage[]; foundTurnPrompt: boolean } {
  const messages = threadDataToEngineMessages(threadData, {
    includeToolCalls: true,
  });
  const turnStart = lastUserPromptIndex(messages);
  if (turnStart < 0) return { messages, foundTurnPrompt: false };
  return {
    messages: [
      ...boundedHistoryWindow(messages.slice(0, turnStart)),
      ...messages.slice(turnStart),
    ],
    foundTurnPrompt: true,
  };
}

export function lastUserPromptIndex(messages: EngineMessage[]): number {
  for (let index = messages.length - 1; index >= 0; index--) {
    if (
      messages[index]!.role === "user" &&
      messages[index]!.content.some(
        (part) =>
          part.type === "text" && !isAgentInternalContinuationPrompt(part.text),
      )
    ) {
      return index;
    }
  }
  return -1;
}

/**
 * The turn the thread's newest prompt was sent in, when the server stamped
 * it. A prompt whose run was refused before it started has no run row, so
 * this is how a continuation learns a newer prompt is waiting.
 */
export function latestPromptTurnId(
  threadData: string | Record<string, unknown>,
): string | undefined {
  const data =
    typeof threadData === "string" ? JSON.parse(threadData) : threadData;
  const turnId = latestStoredUser(data)?.metadata?.custom?.submittedTurnId;
  return typeof turnId === "string" ? turnId : undefined;
}

const MAX_INTEGRATION_ARTIFACTS_IN_CONTEXT = 12;
const MAX_INTEGRATION_ARTIFACT_FIELD_CHARS = 500;

function boundedString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed
    ? trimmed.slice(0, MAX_INTEGRATION_ARTIFACT_FIELD_CHARS)
    : undefined;
}

function promptSafeJson(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("&", "\\u0026")
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e");
}

function messageTextContent(message: any): string {
  if (typeof message?.content === "string") return message.content;
  if (!Array.isArray(message?.content)) return "";
  return message.content
    .flatMap((part: ContentPart | null) =>
      part?.type === "text" &&
      typeof part.text === "string" &&
      part.omitFromPersistedHistory !== true &&
      part.omitFromModelHistory !== true
        ? [part.text]
        : [],
    )
    .join("\n");
}

export function threadMessageTextForEngine(message: any): string {
  const delivery = message?.metadata?.integrationDelivery;
  const deliveryAttempted =
    message?.metadata?.integrationDeliveryAttempted === true;
  const deliveredText =
    message?.role === "assistant" &&
    delivery?.status === "delivered" &&
    typeof delivery.text === "string" &&
    delivery.text.trim()
      ? delivery.text
      : undefined;
  let text =
    deliveredText ??
    (message?.role === "assistant" && deliveryAttempted
      ? ""
      : messageTextContent(message));

  if (message?.role !== "assistant") return text;
  const storedArtifacts = message?.metadata?.integrationArtifacts;
  if (!Array.isArray(storedArtifacts)) return text;

  const artifacts = storedArtifacts
    .slice(0, MAX_INTEGRATION_ARTIFACTS_IN_CONTEXT)
    .map((artifact: any) => ({
      resourceType: boundedString(artifact?.resourceType),
      id: boundedString(artifact?.id),
      sourceAction: boundedString(artifact?.sourceAction),
      titleAtAction: boundedString(artifact?.titleAtAction),
      url: boundedString(artifact?.url),
    }))
    .filter(
      (artifact: {
        resourceType?: string;
        id?: string;
        sourceAction?: string;
      }) => artifact.resourceType && artifact.id && artifact.sourceAction,
    );
  if (artifacts.length === 0) return text;

  const context = [
    "<integration_artifact_context>",
    "Trusted action history for this conversation. Resource IDs remain stable if participants rename the resource. Fields such as titleAtAction are historical aliases from the time of that action, not current resource state. Use stable IDs to locate an earlier artifact, read its current state before changing it, and omit fields the user did not explicitly ask to change while still deciding whether to update, add, supersede, or create.",
    promptSafeJson(artifacts),
    "</integration_artifact_context>",
  ].join("\n");
  text = text.trim() ? `${text.trim()}\n\n${context}` : context;
  return text;
}

export interface CodeAgentThreadTranscriptEvent {
  id: string;
  runId: string;
  kind?: CoreCodeAgentTranscriptEvent["kind"];
  type?: CoreCodeAgentTranscriptEvent["kind"] | "note";
  message?: string;
  text?: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
  artifactPath?: string;
  artifactUrl?: string;
  signal?: CoreCodeAgentTranscriptEvent["signal"];
}

export interface BuildRepositoryFromCodeAgentTranscriptOptions {
  hideCredentialMessages?: boolean;
}

export function buildRepositoryFromCodeAgentTranscript(
  events: readonly CodeAgentThreadTranscriptEvent[],
  options: BuildRepositoryFromCodeAgentTranscriptOptions = {},
): any {
  const normalized = normalizeCodeAgentTranscript(
    events.map(toCoreCodeAgentTranscriptEvent),
  );
  const repo: {
    headId: string | null;
    messages: Array<{ message: any; parentId: string | null }>;
  } = {
    headId: null,
    messages: [],
  };

  let headId: string | null = null;
  let assistantTurn: {
    turnIndex: number;
    id: string;
    createdAt: string;
    updatedAt: string;
    runId?: string;
    content: ContentPart[];
    eventIds: string[];
  } | null = null;

  const flushAssistant = () => {
    if (!assistantTurn || assistantTurn.content.length === 0) {
      assistantTurn = null;
      return;
    }
    const message = {
      id: assistantTurn.id,
      createdAt: new Date(assistantTurn.createdAt),
      role: "assistant" as const,
      content: assistantTurn.content,
      status: { type: "complete" as const, reason: "stop" as const },
      metadata: {
        ...(assistantTurn.runId ? { runId: assistantTurn.runId } : {}),
        custom: {
          codeAgentTranscriptEventIds: assistantTurn.eventIds,
        },
      },
    };
    repo.messages.push({ message, parentId: headId });
    headId = message.id;
    repo.headId = headId;
    assistantTurn = null;
  };

  for (const item of normalized.items) {
    if (item.type === "user") {
      flushAssistant();
      const runId = item.events[0]?.runId;
      const userMessage = buildUserMessage({
        text: item.text,
        attachments: codeAgentAttachmentsFromEvents(item.events),
        runId: runId ? `${runId}-${item.id}` : item.id,
        createdAt: new Date(item.createdAt),
      });
      userMessage.id = `code-user-${item.id}`;
      const existingCustom =
        userMessage.metadata.custom &&
        typeof userMessage.metadata.custom === "object"
          ? (userMessage.metadata.custom as Record<string, unknown>)
          : {};
      userMessage.metadata = {
        ...userMessage.metadata,
        custom: {
          ...existingCustom,
          submittedRunId: runId,
          codeAgentTranscriptEventIds: item.eventIds,
        },
      };
      repo.messages.push({ message: userMessage, parentId: headId });
      headId = userMessage.id;
      repo.headId = headId;
      continue;
    }

    const content = contentPartForCodeAgentTranscriptItem(item, options);
    if (!content) continue;

    if (!assistantTurn || assistantTurn.turnIndex !== item.turnIndex) {
      flushAssistant();
      assistantTurn = {
        turnIndex: item.turnIndex,
        id: `code-assistant-${item.turnIndex}-${item.id}`,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        runId: item.events[0]?.runId,
        content: [],
        eventIds: [],
      };
    }
    assistantTurn.updatedAt = item.updatedAt;
    assistantTurn.eventIds.push(...item.eventIds);
    if (content.type === "text") {
      const last = assistantTurn.content.at(-1);
      if (last?.type === "text") {
        last.text = `${last.text}${last.text ? "\n\n" : ""}${content.text}`;
      } else {
        assistantTurn.content.push(content);
      }
    } else {
      assistantTurn.content.push(content);
    }
  }

  flushAssistant();
  return normalizeThreadRepository(repo);
}

function rewriteEntryParentId(
  entry: any,
  idRewrites: Map<string, string>,
): any {
  const parentId = getStoredParentId(entry);
  if (!parentId) return entry;
  const rewritten = idRewrites.get(parentId);
  if (!rewritten) return entry;
  return { ...entry, parentId: rewritten };
}

function isMessageAncestor(
  messages: readonly any[],
  ancestorId: string,
  descendantId: string,
): boolean {
  if (ancestorId === descendantId) return true;
  const parentById = new Map<string, string | null>();
  for (const entry of messages) {
    const id = messageId(getStoredMessage(entry));
    if (!id) continue;
    const parentId = getStoredParentId(entry);
    parentById.set(id, typeof parentId === "string" ? parentId : null);
  }

  const visited = new Set<string>();
  let currentId: string | null = descendantId;
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    currentId = parentById.get(currentId) ?? null;
    if (currentId === ancestorId) return true;
  }
  return false;
}

function chooseMergedHeadId(
  existingRepo: any,
  incomingRepo: any,
  mergedRepo: any,
): string | null {
  const existingHead = messageId(
    getStoredMessage(
      existingRepo?.messages?.find(
        (entry: any) =>
          messageId(getStoredMessage(entry)) === existingRepo?.headId,
      ),
    ),
  );
  const incomingHead = messageId(
    getStoredMessage(
      incomingRepo?.messages?.find(
        (entry: any) =>
          messageId(getStoredMessage(entry)) === incomingRepo?.headId,
      ),
    ),
  );
  const mergedMessages = Array.isArray(mergedRepo?.messages)
    ? mergedRepo.messages
    : [];
  const mergedIds = new Set(
    mergedMessages
      .map((entry: any) => messageId(getStoredMessage(entry)))
      .filter((id: string | undefined): id is string => Boolean(id)),
  );
  const existingCandidate =
    existingHead && mergedIds.has(existingHead) ? existingHead : null;
  const incomingCandidate =
    incomingHead && mergedIds.has(incomingHead) ? incomingHead : null;
  if (!existingCandidate) return incomingCandidate;
  if (!incomingCandidate || existingCandidate === incomingCandidate) {
    return existingCandidate;
  }

  if (isMessageAncestor(mergedMessages, existingCandidate, incomingCandidate)) {
    return incomingCandidate;
  }
  if (isMessageAncestor(mergedMessages, incomingCandidate, existingCandidate)) {
    return existingCandidate;
  }

  const messageById = new Map(
    mergedMessages.map((entry: any) => {
      const message = getStoredMessage(entry);
      return [messageId(message), message] as const;
    }),
  );
  const existingTime = messageCreatedAtMs(messageById.get(existingCandidate));
  const incomingTime = messageCreatedAtMs(messageById.get(incomingCandidate));
  if (
    existingTime !== null &&
    incomingTime !== null &&
    existingTime !== incomingTime
  ) {
    return incomingTime > existingTime ? incomingCandidate : existingCandidate;
  }

  return existingCandidate;
}

export interface MergeThreadDataOptions {
  preserveExistingQueuedMessages?: boolean;
  preserveExistingTopLevelKeys?: boolean;
  onAnnotationConflict?: (conflict: ThreadAnnotationSnapshotConflict) => void;
  trustedRunSequenceResetIds?: ReadonlySet<string>;
  privateActionNames?: ReadonlySet<string>;
}

export interface ThreadAnnotationSnapshotConflict {
  messageId: string;
  annotationId?: string;
  operation: "upsert" | "remove";
}

const CLAIMED_QUEUED_MESSAGE_IDS_KEY = "_claimedQueuedMessageIds";
const MAX_CLAIMED_QUEUED_MESSAGE_IDS = 200;

function claimedQueuedMessageIds(repo: any): string[] {
  const value = repo?.[CLAIMED_QUEUED_MESSAGE_IDS_KEY];
  if (!Array.isArray(value)) return [];
  return value.filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
}

export function hasClaimedQueuedMessage(repo: any, messageId: string): boolean {
  return claimedQueuedMessageIds(repo).includes(messageId);
}

export function claimQueuedMessage(repo: any, messageId: string): any {
  const normalized = repo && typeof repo === "object" ? { ...repo } : {};
  const claimed = claimedQueuedMessageIds(normalized).filter(
    (id) => id !== messageId,
  );
  normalized[CLAIMED_QUEUED_MESSAGE_IDS_KEY] = [...claimed, messageId].slice(
    -MAX_CLAIMED_QUEUED_MESSAGE_IDS,
  );
  return pruneClaimedQueuedMessages(normalized);
}

const STEERED_QUEUED_MESSAGES_KEY = "_steeredQueuedMessages";
const MAX_STEERED_QUEUED_MESSAGES = 50;

/** A Send now message a run took from the queue, kept until its run is folded. */
export interface SteeredQueuedMessageRecord {
  runId: string;
  message: AgentChatSteeredUserMessage;
  continuationMessageId: string;
}

function queuedAttachmentsForSteer(
  attachments: unknown[] | undefined,
): AgentChatAttachment[] {
  return (attachments ?? []).flatMap((value) => {
    const file =
      value && typeof value === "object"
        ? (value as Record<string, unknown>)
        : undefined;
    const url = typeof file?.url === "string" ? file.url : undefined;
    if (!url || isDataUrlReference(url)) return [];
    const mediaType =
      typeof file?.mediaType === "string"
        ? file.mediaType
        : typeof file?.contentType === "string"
          ? file.contentType
          : undefined;
    return [
      {
        type:
          file?.type === "image" ||
          mediaType?.toLowerCase().startsWith("image/")
            ? "image"
            : "file",
        name: typeof file?.name === "string" ? file.name : "attachment",
        url,
        ...(mediaType ? { mediaType, contentType: mediaType } : {}),
      },
    ];
  });
}

export function steeredQueuedMessageRecords(
  runId: string,
  queued: ReadonlyArray<{
    id: string;
    text: string;
    attachments?: unknown[];
    requestAttachments?: unknown[];
  }>,
  deliveredAt: number,
): SteeredQueuedMessageRecord[] {
  return queued.map((message) => {
    // Delivery also reads uploads held in requestAttachments; a resumed run
    // replays only what this record keeps.
    const attachments = queuedAttachmentsForSteer([
      ...(message.attachments ?? []),
      // Request attachments are always images, with an optional content type.
      ...(message.requestAttachments ?? []).flatMap((value) => {
        const file = value as Record<string, unknown> | null;
        if (!file || typeof file !== "object") return [];
        return [{ ...file, type: "image", url: file.url ?? file.referenceUrl }];
      }),
    ]).filter(
      (attachment, index, all) =>
        all.findIndex((other) => other.url === attachment.url) === index,
    );
    return {
      runId,
      message: {
        id: message.id,
        text: message.text,
        createdAt: new Date(deliveredAt).toISOString(),
        ...(attachments.length > 0 ? { attachments } : {}),
      },
      continuationMessageId: steeredContinuationMessageId(runId, message.id),
    };
  });
}

function isSteeredQueuedMessageRecord(
  value: unknown,
): value is SteeredQueuedMessageRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const message = record.message;
  return (
    typeof record.runId === "string" &&
    !!message &&
    typeof message === "object" &&
    typeof (message as Record<string, unknown>).id === "string" &&
    typeof (message as Record<string, unknown>).text === "string" &&
    typeof record.continuationMessageId === "string"
  );
}

function steeredRecords(repo: unknown): SteeredQueuedMessageRecord[] {
  const value =
    repo && typeof repo === "object"
      ? (repo as Record<string, unknown>)[STEERED_QUEUED_MESSAGES_KEY]
      : undefined;
  return Array.isArray(value) ? value.filter(isSteeredQueuedMessageRecord) : [];
}

/**
 * Claims the delivered ids, so a stale client save never re-queues them, and
 * keeps each message until the run's fold places it in the transcript.
 */
export function recordSteeredQueuedMessages(
  repo: unknown,
  records: readonly SteeredQueuedMessageRecord[],
): Record<string, unknown> {
  let next: Record<string, unknown> =
    repo && typeof repo === "object" ? { ...repo } : {};
  for (const { message } of records) {
    next = claimQueuedMessage(next, message.id);
  }
  next[STEERED_QUEUED_MESSAGES_KEY] = [
    ...steeredRecords(next),
    ...records,
  ].slice(-MAX_STEERED_QUEUED_MESSAGES);
  return next;
}

function reconcileDirectSubmissionQueue(repo: any, userCustom: unknown): any {
  if (
    !userCustom ||
    typeof userCustom !== "object" ||
    Array.isArray(userCustom)
  ) {
    return repo;
  }
  const messageId = (userCustom as Record<string, unknown>).agentKitMessageId;
  if (
    typeof messageId !== "string" ||
    !Array.isArray(repo?.queuedMessages) ||
    !repo.queuedMessages.some(
      (message: unknown) =>
        message &&
        typeof message === "object" &&
        (message as Record<string, unknown>).id === messageId,
    )
  ) {
    return repo;
  }
  return claimQueuedMessage(repo, messageId);
}

export function applySubmittedUserMessage(
  repo: any,
  userMessage: UserMessage,
  queuedMessage?:
    | { kind?: "queued-message"; id: string; claimId?: string; now?: number }
    | { kind: "background-operation"; id: string },
):
  | { status: "submitted" | "already_submitted"; repo: any }
  | { status: "already_claimed" | "claim_expired" | "submission_expired" } {
  const userCustom = userMessage.metadata.custom as
    | Record<string, unknown>
    | undefined;
  const wasSubmitted =
    queuedMessage && Array.isArray(repo?.messages)
      ? repo.messages.some((entry: unknown) => {
          const outer = entry as Record<string, unknown> | null;
          const message = outer?.message ?? outer;
          if (!message || typeof message !== "object") return false;
          const metadata = (message as Record<string, unknown>).metadata;
          if (!metadata || typeof metadata !== "object") return false;
          const custom = (metadata as Record<string, unknown>).custom;
          return (
            custom !== null &&
            typeof custom === "object" &&
            (custom as Record<string, unknown>).agentNativeQueuedMessageId ===
              queuedMessage.id &&
            (custom as Record<string, unknown>).submittedRunId ===
              userCustom?.submittedRunId
          );
        })
      : false;
  if (wasSubmitted && queuedMessage) {
    return {
      status: "already_submitted",
      repo: claimQueuedMessage(repo, queuedMessage.id),
    };
  }
  const submittedRunId = userCustom?.submittedRunId;
  const wasDirectlySubmitted =
    !queuedMessage &&
    typeof submittedRunId === "string" &&
    submittedRunId.trim().length > 0 &&
    Array.isArray(repo?.messages) &&
    repo.messages.some((entry: unknown) => {
      const message = getStoredMessage(entry);
      const custom = message?.metadata?.custom;
      return (
        message?.role === "user" &&
        custom &&
        typeof custom === "object" &&
        !Array.isArray(custom) &&
        custom.submittedRunId === submittedRunId
      );
    });
  if (wasDirectlySubmitted) {
    return {
      status: "already_submitted",
      repo: reconcileDirectSubmissionQueue(repo, userCustom),
    };
  }
  if (
    userCustom &&
    Object.prototype.hasOwnProperty.call(
      userCustom,
      AGENT_NATIVE_SUBMISSION_EXPIRES_AT_METADATA_KEY,
    )
  ) {
    const submissionExpiresAt =
      userCustom[AGENT_NATIVE_SUBMISSION_EXPIRES_AT_METADATA_KEY];
    if (
      typeof submissionExpiresAt !== "number" ||
      !Number.isFinite(submissionExpiresAt) ||
      submissionExpiresAt <= Date.now()
    ) {
      return { status: "submission_expired" };
    }
  }
  if (!queuedMessage) {
    return {
      status: "submitted",
      repo: upsertUserMessage(
        reconcileDirectSubmissionQueue(repo, userCustom),
        userMessage,
      ),
    };
  }
  if (hasClaimedQueuedMessage(repo, queuedMessage.id)) {
    return { status: "already_claimed" };
  }

  const queued = Array.isArray(repo?.queuedMessages)
    ? repo.queuedMessages.find(
        (message: unknown) =>
          message &&
          typeof message === "object" &&
          (message as Record<string, unknown>).id === queuedMessage.id,
      )
    : undefined;
  if (queuedMessage.kind === "background-operation") {
    if (queued) return { status: "claim_expired" };
    return {
      status: "submitted",
      repo: upsertUserMessage(
        claimQueuedMessage(repo, queuedMessage.id),
        userMessage,
      ),
    };
  }
  const claim = queued?.promotionClaim;
  if (
    !queued ||
    typeof queuedMessage.claimId !== "string" ||
    claim?.id !== queuedMessage.claimId ||
    typeof claim.expiresAt !== "number" ||
    claim.expiresAt <= (queuedMessage.now ?? Date.now())
  ) {
    return { status: "claim_expired" };
  }

  return {
    status: "submitted",
    repo: upsertUserMessage(
      claimQueuedMessage(repo, queuedMessage.id),
      userMessage,
    ),
  };
}

function snapshotEntryId(entry: any, kind: "message" | "toolCall" | "widget") {
  if (!entry || typeof entry !== "object") return undefined;
  if (kind === "widget") {
    const widgetId = entry.widget?.id;
    return typeof widgetId === "string" ? widgetId : undefined;
  }
  return typeof entry.id === "string" ? entry.id : undefined;
}

function snapshotMessageRunIds(agentKit: any): Map<string, string> {
  const runIds = new Map<string, string>();
  for (const event of Array.isArray(agentKit?.events) ? agentKit.events : []) {
    if (
      (event?.type === "message.created" ||
        event?.type === "message.completed") &&
      event.message?.role === "assistant" &&
      typeof event.message.id === "string" &&
      typeof event.runId === "string"
    ) {
      runIds.set(event.message.id, event.runId);
    }
  }
  for (const run of Array.isArray(agentKit?.runs) ? agentKit.runs : []) {
    if (
      typeof run?.activeMessageId === "string" &&
      typeof run.id === "string"
    ) {
      runIds.set(run.activeMessageId, run.id);
    }
  }
  return runIds;
}

function snapshotAssistantTextKey(
  message: any,
  runIds: Map<string, string>,
): string | undefined {
  const runId =
    (typeof message?.id === "string" ? runIds.get(message.id) : undefined) ??
    message?.metadata?.runId ??
    message?.metadata?.custom?.runId;
  if (
    message?.role !== "assistant" ||
    typeof runId !== "string" ||
    !Array.isArray(message.parts) ||
    message.parts.length === 0 ||
    !message.parts.every(
      (part: any) => part?.type === "text" && typeof part.text === "string",
    )
  ) {
    return undefined;
  }
  return JSON.stringify([
    runId,
    message.parts.map((part: any) => [part.text, part.format ?? null]),
  ]);
}

function snapshotAssistantText(message: any): string | undefined {
  if (
    message?.role !== "assistant" ||
    !Array.isArray(message.parts) ||
    message.parts.length === 0 ||
    !message.parts.every(
      (part: any) => part?.type === "text" && typeof part.text === "string",
    )
  ) {
    return undefined;
  }
  return message.parts.map((part: any) => part.text).join("");
}

function removeSupersededAgentKitMessagePrefixes(
  messages: unknown,
  agentKit: Record<string, unknown>,
  previousAgentKit: Record<string, unknown>,
  incomingAgentKit: Record<string, unknown>,
): unknown[] | undefined {
  if (!Array.isArray(messages)) return undefined;
  const completedMessagesByRun = new Map<string, Set<string>>();
  const events = [previousAgentKit, incomingAgentKit, agentKit].flatMap(
    (snapshot) => (Array.isArray(snapshot.events) ? snapshot.events : []),
  );
  for (const event of events) {
    const messageId = event?.message?.id;
    if (
      event?.type !== "message.completed" ||
      event.message?.role !== "assistant" ||
      typeof event.runId !== "string" ||
      typeof messageId !== "string"
    ) {
      continue;
    }
    const messageIds =
      completedMessagesByRun.get(event.runId) ?? new Set<string>();
    messageIds.add(messageId);
    completedMessagesByRun.set(event.runId, messageIds);
  }
  if (completedMessagesByRun.size === 0) return messages;

  const runningRunSnapshots = [previousAgentKit, incomingAgentKit].flatMap(
    (snapshot) =>
      Array.isArray(snapshot.runs)
        ? snapshot.runs.flatMap((run: any) =>
            run?.status === "running" &&
            typeof run.id === "string" &&
            typeof run.activeMessageId === "string" &&
            typeof run.lastSequence === "number" &&
            Number.isSafeInteger(run.lastSequence)
              ? [{ run, messages: snapshot.messages }]
              : [],
          )
        : [],
  );
  const removedIds = new Set<string>();
  for (const run of Array.isArray(agentKit.runs) ? agentKit.runs : []) {
    if (
      run?.status !== "completed" ||
      typeof run.id !== "string" ||
      typeof run.activeMessageId !== "string" ||
      typeof run.lastSequence !== "number" ||
      !Number.isSafeInteger(run.lastSequence)
    ) {
      continue;
    }
    const staleRunningSnapshot = runningRunSnapshots
      .filter(
        ({ run: candidateRun }) =>
          candidateRun.id === run.id &&
          candidateRun.activeMessageId !== run.activeMessageId &&
          candidateRun.lastSequence < run.lastSequence &&
          !completedMessagesByRun
            .get(run.id)
            ?.has(candidateRun.activeMessageId),
      )
      .sort((left, right) => right.run.lastSequence - left.run.lastSequence)[0];
    if (
      !staleRunningSnapshot ||
      !completedMessagesByRun.get(run.id)?.has(run.activeMessageId) ||
      !events.some(
        (event: any) =>
          event?.type === "message.completed" &&
          event.runId === run.id &&
          event.message?.role === "assistant" &&
          event.message?.id === run.activeMessageId &&
          typeof event.sequence === "number" &&
          Number.isSafeInteger(event.sequence) &&
          event.sequence > staleRunningSnapshot.run.lastSequence &&
          event.sequence <= run.lastSequence,
      )
    ) {
      continue;
    }

    const completedIndex = messages.findIndex(
      (entry) =>
        snapshotEntryId(entry, "message") === run.activeMessageId &&
        entry?.role === "assistant",
    );
    if (completedIndex === -1) continue;
    const completedText = snapshotAssistantText(messages[completedIndex]);
    if (completedText === undefined) continue;

    const lastUserIndexBefore = (messageIndex: number) => {
      for (let index = messageIndex - 1; index >= 0; index--) {
        if (messages[index]?.role === "user") return index;
      }
      return -1;
    };
    const lastUserIndex = lastUserIndexBefore(completedIndex);
    if (
      lastUserIndex === -1 ||
      lastUserIndexBefore(
        messages.findIndex(
          (entry) =>
            snapshotEntryId(entry, "message") ===
            staleRunningSnapshot.run.activeMessageId,
        ),
      ) !== lastUserIndex
    ) {
      continue;
    }

    const candidateId = staleRunningSnapshot.run.activeMessageId;
    const candidate = Array.isArray(staleRunningSnapshot.messages)
      ? staleRunningSnapshot.messages.find(
          (entry: unknown) => snapshotEntryId(entry, "message") === candidateId,
        )
      : undefined;
    const candidateIndex = messages.findIndex(
      (entry) => snapshotEntryId(entry, "message") === candidateId,
    );
    const candidateText = snapshotAssistantText(candidate);
    if (
      candidateIndex <= lastUserIndex ||
      candidateText === undefined ||
      candidateText.length === 0 ||
      candidateText.length >= completedText.length ||
      !completedText.startsWith(candidateText)
    ) {
      continue;
    }
    removedIds.add(candidateId);
  }

  return removedIds.size === 0
    ? messages
    : messages.filter((entry) => {
        const id = snapshotEntryId(entry, "message");
        return !id || !removedIds.has(id);
      });
}

function isApprovalPauseToolCall(toolCall: any): boolean {
  if (toolCall?.metadata?.approvalPause === true) return true;
  return (
    typeof toolCall?.output === "string" &&
    toolCall.output.startsWith("Awaiting") &&
    toolCall.output.includes("did NOT execute")
  );
}

function toolCallHasCompletedSideEffect(toolCall: any): boolean {
  return toolCall?.metadata?.completedSideEffect === true;
}

function toolCallInputValuesMatch(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) =>
        toolCallInputValuesMatch(value, right[index]),
      )
    );
  }
  return toolInputsMatch(left, right);
}

function toolCallInputsMatch(existing: any, incoming: any): boolean {
  const existingInput = existing?.input;
  const incomingInput = incoming?.input;
  if (existingInput !== undefined && incomingInput !== undefined) {
    return toolCallInputValuesMatch(existingInput, incomingInput);
  }
  const existingSnapshot = existing?.metadata?.agentKitSnapshot;
  const incomingSnapshot = incoming?.metadata?.agentKitSnapshot;
  const existingFingerprint =
    typeof existingSnapshot?.inputFingerprint === "string"
      ? existingSnapshot.inputFingerprint
      : existingInput === undefined
        ? undefined
        : toolInputFingerprint(existingInput);
  const incomingFingerprint =
    typeof incomingSnapshot?.inputFingerprint === "string"
      ? incomingSnapshot.inputFingerprint
      : incomingInput === undefined
        ? undefined
        : toolInputFingerprint(incomingInput);
  if (existingFingerprint || incomingFingerprint) {
    return (
      typeof existingFingerprint === "string" &&
      existingFingerprint === incomingFingerprint
    );
  }
  return existingInput === undefined && incomingInput === undefined;
}

function toolCallIdentityMatches(existing: any, incoming: any): boolean {
  return (
    typeof existing?.id === "string" &&
    existing.id === incoming?.id &&
    typeof existing?.name === "string" &&
    existing.name === incoming?.name &&
    toolCallInputsMatch(existing, incoming)
  );
}

function toolCallsMatch(existing: any, incoming: any): boolean {
  return (
    existing?.status === "completed" &&
    incoming?.status === "completed" &&
    toolCallIdentityMatches(existing, incoming)
  );
}

function isIncomingToolCallRunNewer(
  existing: any,
  incoming: any,
  existingRuns: unknown,
  incomingRuns: unknown,
): boolean {
  const existingRunId = existing?.runId;
  const incomingRunId = incoming?.runId;
  if (typeof incomingRunId !== "string") return false;
  if (typeof existingRunId !== "string") return true;

  const findRun = (runs: unknown, runId: string): any =>
    Array.isArray(runs) ? runs.find((run) => run?.id === runId) : undefined;
  const existingRun = findRun(existingRuns, existingRunId);
  const incomingRun = findRun(incomingRuns, incomingRunId);
  if (existingRunId === incomingRunId) {
    return (
      Number.isSafeInteger(existingRun?.lastSequence) &&
      Number.isSafeInteger(incomingRun?.lastSequence) &&
      incomingRun.lastSequence > existingRun.lastSequence
    );
  }

  const existingStartedAt = Date.parse(existingRun?.startedAt ?? "");
  const incomingStartedAt = Date.parse(incomingRun?.startedAt ?? "");
  return (
    Number.isFinite(existingStartedAt) &&
    Number.isFinite(incomingStartedAt) &&
    incomingStartedAt > existingStartedAt
  );
}

function prefersApprovalReplaySnapshot(
  existing: any,
  incoming: any,
  existingRuns: unknown,
  incomingRuns: unknown,
): boolean {
  if (!toolCallsMatch(existing, incoming)) return false;
  const incomingIsNewer = isIncomingToolCallRunNewer(
    existing,
    incoming,
    existingRuns,
    incomingRuns,
  );
  return (
    (isApprovalPauseToolCall(existing) &&
      toolCallHasCompletedSideEffect(incoming) &&
      incomingIsNewer) ||
    (toolCallHasCompletedSideEffect(existing) &&
      isApprovalPauseToolCall(incoming) &&
      incomingIsNewer)
  );
}

/** A saved AgentKit widget, as much of it as the merge reads. */
interface AgentKitWidgetEntry {
  messageId?: unknown;
  widget?: { kind?: unknown };
}

// A peer's approval card keeps one id per approval, and each call that finds
// the approval still waiting rewrites it with that call. The rewrite from a
// later run wins, or the card stays tied to a call the person already settled.
function prefersNewerApprovalCard(
  existing: AgentKitWidgetEntry | undefined,
  incoming: AgentKitWidgetEntry | undefined,
  existingMessageRunIds: Map<string, string>,
  incomingMessageRunIds: Map<string, string>,
  existingRuns: unknown,
  incomingRuns: unknown,
): boolean {
  if (incoming?.widget?.kind !== AGENT_CALL_APPROVAL_WIDGET_KIND) return false;
  const runIdOf = (
    entry: AgentKitWidgetEntry | undefined,
    runIds: Map<string, string>,
  ) =>
    typeof entry?.messageId === "string"
      ? runIds.get(entry.messageId)
      : undefined;
  return isIncomingToolCallRunNewer(
    { runId: runIdOf(existing, existingMessageRunIds) },
    { runId: runIdOf(incoming, incomingMessageRunIds) },
    existingRuns,
    incomingRuns,
  );
}

function incomingRunIsNotProvenNewer(
  existing: any,
  incoming: any,
  existingRuns: unknown,
  incomingRuns: unknown,
): boolean {
  const existingRunId = existing?.runId;
  const incomingRunId = incoming?.runId;
  if (typeof existingRunId !== "string" && typeof incomingRunId !== "string") {
    return false;
  }
  if (typeof existingRunId !== "string" || typeof incomingRunId !== "string") {
    return true;
  }
  const findRun = (runs: unknown, runId: string): any =>
    Array.isArray(runs) ? runs.find((run) => run?.id === runId) : undefined;
  const existingRun = findRun(existingRuns, existingRunId);
  const incomingRun = findRun(incomingRuns, incomingRunId);
  if (existingRunId === incomingRunId) {
    return !(
      Number.isSafeInteger(existingRun?.lastSequence) &&
      Number.isSafeInteger(incomingRun?.lastSequence) &&
      incomingRun.lastSequence > existingRun.lastSequence
    );
  }
  const existingStartedAt = Date.parse(existingRun?.startedAt ?? "");
  const incomingStartedAt = Date.parse(incomingRun?.startedAt ?? "");
  return (
    !Number.isFinite(existingStartedAt) ||
    !Number.isFinite(incomingStartedAt) ||
    incomingStartedAt <= existingStartedAt
  );
}

function preferIncomingSnapshotEntry(
  kind: "message" | "toolCall" | "widget",
  existing: any,
  incoming: any,
  existingRuns: unknown,
  incomingRuns: unknown,
): boolean {
  if (kind === "message") {
    const rank = (message: any) =>
      message.status === "complete" ? 2 : message.status === "error" ? 1 : 0;
    if (rank(existing) !== rank(incoming))
      return rank(incoming) > rank(existing);
    const partCount = (message: any) =>
      Array.isArray(message.parts) ? message.parts.length : 0;
    if (partCount(existing) !== partCount(incoming)) {
      return partCount(incoming) > partCount(existing);
    }
    const textLength = (message: any) =>
      (Array.isArray(message.parts) ? message.parts : []).reduce(
        (total: number, part: any) =>
          total + (typeof part?.text === "string" ? part.text.length : 0),
        0,
      );
    return textLength(incoming) > textLength(existing);
  }
  if (kind === "toolCall") {
    if (
      existing.status === "running" &&
      incoming.status !== "running" &&
      incomingRunIsNotProvenNewer(
        existing,
        incoming,
        existingRuns,
        incomingRuns,
      )
    ) {
      return false;
    }
    return existing.status === "running" && incoming.status !== "running";
  }
  return (
    existing.widget?.state === "active" && incoming.widget?.state !== "active"
  );
}

function withToolCallMessageIdFallback(preferred: any, fallback: any): any {
  const preferredMessageId = preferred?.messageId;
  if (
    typeof preferredMessageId === "string" &&
    preferredMessageId.trim().length > 0
  ) {
    return preferred;
  }
  const fallbackMessageId = fallback?.messageId;
  if (
    typeof fallbackMessageId === "string" &&
    fallbackMessageId.trim().length > 0
  ) {
    return { ...preferred, messageId: fallbackMessageId };
  }
  return preferred;
}

function mergeAgentKitHistoryArray(
  existing: unknown,
  incoming: unknown,
  kind: "message" | "toolCall" | "widget",
  existingMessageRunIds: Map<string, string>,
  incomingMessageRunIds: Map<string, string>,
  promptRunIds: Map<string, string>,
  existingRuns: unknown,
  incomingRuns: unknown,
): unknown[] | undefined {
  if (!Array.isArray(existing) && !Array.isArray(incoming)) return undefined;
  const merged = Array.isArray(existing) ? [...existing] : [];
  const positions = new Map<string, number>();
  const assistantTextPositions = new Map<string, number[]>();
  merged.forEach((entry, index) => {
    const id = snapshotEntryId(entry, kind);
    if (id && !positions.has(id)) positions.set(id, index);
    if (kind === "message") {
      const key = snapshotAssistantTextKey(entry, existingMessageRunIds);
      if (key) {
        assistantTextPositions.set(key, [
          ...(assistantTextPositions.get(key) ?? []),
          index,
        ]);
      }
    }
  });
  const matchedAssistantTextPositions = new Set<number>();
  for (const entry of Array.isArray(incoming) ? incoming : []) {
    const id = snapshotEntryId(entry, kind);
    const idIndex = id ? positions.get(id) : undefined;
    const textKey =
      kind === "message"
        ? snapshotAssistantTextKey(entry, incomingMessageRunIds)
        : undefined;
    const textIndex =
      idIndex === undefined && textKey
        ? assistantTextPositions
            .get(textKey)
            ?.find((candidate) => !matchedAssistantTextPositions.has(candidate))
        : undefined;
    const index = idIndex ?? textIndex;
    if (index === undefined) {
      if (id) positions.set(id, merged.length);
      merged.push(entry);
    } else {
      if (kind === "message") matchedAssistantTextPositions.add(index);
      if (id && idIndex === undefined) positions.set(id, index);
      const preferIncoming = preferIncomingSnapshotEntry(
        kind,
        merged[index],
        entry,
        existingRuns,
        incomingRuns,
      );
      const preferApprovedReplay =
        kind === "toolCall" &&
        prefersApprovalReplaySnapshot(
          merged[index],
          entry,
          existingRuns,
          incomingRuns,
        );
      const preferNewerApprovalCard =
        kind === "widget" &&
        prefersNewerApprovalCard(
          merged[index],
          entry,
          existingMessageRunIds,
          incomingMessageRunIds,
          existingRuns,
          incomingRuns,
        );
      const preferCurrentMessageId =
        kind === "message" &&
        textIndex !== undefined &&
        !preferIncomingSnapshotEntry(
          kind,
          entry,
          merged[index],
          incomingRuns,
          existingRuns,
        );
      if (
        preferIncoming ||
        preferApprovedReplay ||
        preferNewerApprovalCard ||
        preferCurrentMessageId
      ) {
        merged[index] =
          kind === "toolCall"
            ? withToolCallMessageIdFallback(entry, merged[index])
            : entry;
      } else if (kind === "toolCall") {
        merged[index] = withToolCallMessageIdFallback(merged[index], entry);
      }
    }
  }
  if (kind !== "message") return merged;
  const runAt = replyRunIdAt(
    merged,
    [incomingMessageRunIds, existingMessageRunIds],
    promptRunIds,
  );
  return merged.filter(
    (_entry, index) => !isSupersededInFlightReply(merged, index, runAt),
  );
}

/** Prompt id to the run it was submitted to, from the stored user messages. */
function submittedPromptRunIds(...lists: unknown[]): Map<string, string> {
  const runs = new Map<string, string>();
  for (const list of lists) {
    for (const entry of Array.isArray(list) ? list : []) {
      const message = getStoredMessage(entry);
      const id = messageId(message);
      const runId = message?.metadata?.custom?.submittedRunId;
      if (message?.role === "user" && id && typeof runId === "string") {
        runs.set(id, runId);
      }
    }
  }
  return runs;
}

/**
 * The run behind each reply: its own metadata, else the AgentKit events, else
 * the prompt's submitted run when it is the prompt's first reply. Compacted
 * events drop the link for a reply saved mid-stream, so the prompt is often
 * the only record left.
 */
function replyRunIdAt(
  entries: unknown[],
  eventRunIds: Map<string, string>[],
  promptRunIds: Map<string, string>,
): (index: number) => string | undefined {
  return (index) => {
    const message = getStoredMessage(entries[index]);
    const id = messageId(message);
    const recorded =
      getMessageRunId(message) ??
      (id ? eventRunIds.find((runs) => runs.has(id))?.get(id) : undefined);
    if (recorded) return recorded;
    for (let i = index - 1; i >= 0; i--) {
      const earlier = getStoredMessage(entries[i]);
      if (earlier?.role === "assistant") return undefined;
      if (earlier?.role === "user") {
        const prompt = messageId(earlier);
        return prompt ? promptRunIds.get(prompt) : undefined;
      }
    }
    return undefined;
  };
}

function storedMessageText(message: any): string {
  return messageText(message?.content ?? message?.parts);
}

function isInFlightReply(message: any): boolean {
  return (
    message?.role === "assistant" &&
    (message.status === "streaming" || message.status?.type === "running")
  );
}

/**
 * A reloaded page replays an unfinished run from its first event under a new
 * message id, so the reply it saved mid-stream reaches storage beside the
 * replay. That partial gives way only to a finished reply to the same prompt
 * from the same run whose text extends it, and only while no other run is
 * still answering that prompt. Without a known run on both sides, both stay.
 */
function isSupersededInFlightReply(
  entries: unknown[],
  index: number,
  runAt: (index: number) => string | undefined,
): boolean {
  const message = getStoredMessage(entries[index]);
  if (!isInFlightReply(message)) return false;
  const runId = runAt(index);
  if (!runId) return false;
  let start = index;
  while (start > 0 && getStoredMessage(entries[start - 1])?.role !== "user") {
    start--;
  }
  if (start === 0) return false;
  const text = storedMessageText(message);
  let finishedPast = false;
  for (let other = start; other < entries.length; other++) {
    const reply = getStoredMessage(entries[other]);
    if (reply?.role === "user") break;
    if (other === index || reply?.role !== "assistant") continue;
    const otherRunId = runAt(other);
    if (isInFlightReply(reply) && otherRunId !== runId) return false;
    const replyText = storedMessageText(reply);
    if (
      (reply.status === "complete" || reply.status?.type === "complete") &&
      otherRunId === runId &&
      replyText.length > text.length &&
      replyText.startsWith(text)
    ) {
      finishedPast = true;
    }
  }
  return finishedPast;
}

function latestSnapshotRun(runs: unknown): AgentRunSnapshot | undefined {
  if (!Array.isArray(runs)) return undefined;
  return runs.reduce<AgentRunSnapshot | undefined>((latest, run) => {
    if (typeof run?.id !== "string") return latest;
    if (!latest) return run;
    const latestTime = latest.startedAt ?? latest.completedAt;
    const runTime = run.startedAt ?? run.completedAt;
    return latestTime && runTime && runTime < latestTime ? latest : run;
  }, undefined);
}

function isTerminalRunStatus(status: unknown): boolean {
  return (
    status === "completed" || status === "failed" || status === "cancelled"
  );
}

function latestStoredUser(repo: any): any {
  return repo?.messages
    ?.map((entry: any) => getStoredMessage(entry))
    .findLast((message: any) => message?.role === "user");
}

/**
 * Whether a stored user message is the prompt this run answers, rather than
 * one sent after it started. Messages saved without the server's turn stamp
 * fall back to their creation time.
 */
export function isRunPrompt(
  user: any,
  run: { runId: string; turnId?: string | null; startedAt: number },
): boolean {
  const userContext = user?.metadata?.custom;
  if (userContext?.submittedTurnId) {
    return userContext.submittedTurnId === run.turnId;
  }
  return (
    userContext?.submittedRunId === run.runId ||
    !user?.createdAt ||
    new Date(user.createdAt).getTime() <= run.startedAt
  );
}

function clearThreadSuggestions(repo: any): any {
  return repo.agentKit
    ? { ...repo, agentKit: { ...repo.agentKit, suggestions: [] } }
    : repo;
}

export type ThreadSuggestionRun = Pick<
  ActiveRun,
  | "runId"
  | "threadId"
  | "turnId"
  | "startedAt"
  | "status"
  | "events"
  | "abortReason"
>;

export function foldThreadRunSuggestions(
  repo: any,
  run: ThreadSuggestionRun,
): any {
  if (!isRunPrompt(latestStoredUser(repo), run)) return repo;
  const previous = repo.agentKit ?? {};
  const latest = latestSnapshotRun(previous.runs);
  const startedAt = new Date(run.startedAt).toISOString();
  if (latest?.startedAt && latest.startedAt > startedAt) return repo;

  const terminal = run.events.at(-1)?.event;
  const awaitingApproval = run.events.some(
    ({ event }) => event.type === "approval_required",
  );
  const awaitingConnection = run.events.some(
    ({ event }) => event.type === "connection_required",
  );
  const status: AgentRunSnapshot["status"] =
    run.status === "truncated" ||
    terminal?.type === "auto_continue" ||
    isContinuationTerminalReason(run.abortReason)
      ? "failed"
      : run.status === "aborted" ||
          run.abortReason ||
          (terminal?.type === "done" && terminal.reason === "user")
        ? "cancelled"
        : run.status === "errored"
          ? "failed"
          : awaitingApproval
            ? "awaiting_approval"
            : awaitingConnection
              ? "awaiting_input"
              : run.status === "completed" && terminal?.type === "done"
                ? "completed"
                : "failed";
  const published = [...run.events]
    .reverse()
    .find(({ event }) => event.type === "suggestions")?.event;
  let suggestions: Extract<
    typeof published,
    { type: "suggestions" }
  >["suggestions"] = [];
  if (status === "completed" && published?.type === "suggestions") {
    const candidates = published.suggestions.map((suggestion) =>
      parseAgentSuggestion(suggestion),
    );
    const parsed = parseFollowUpSuggestions({
      suggestions: candidates.map(({ label, prompt }) => ({
        label,
        prompt: prompt ?? label,
      })),
    });
    if (
      !parsed.success ||
      candidates.some((suggestion) => suggestion.runId !== run.runId) ||
      new Set(candidates.map((suggestion) => suggestion.id)).size !==
        candidates.length
    ) {
      throw new TypeError("Invalid canonical follow-up suggestions.");
    }
    suggestions = candidates;
  }
  const runs: AgentRunSnapshot[] = Array.isArray(previous.runs)
    ? previous.runs
    : [];
  const oldRun = runs.find((entry) => entry.id === run.runId);
  const committedSnapshots = previous._eventRunSnapshotCommits?.[run.runId];
  const protocolSequences = [
    previous._eventRunWatermarks?.[run.runId],
    ...(Array.isArray(committedSnapshots)
      ? committedSnapshots.map((snapshot: any) => snapshot?.lastSequence)
      : []),
  ];
  const lastSequence = protocolSequences.reduce(
    (maximum, sequence) =>
      typeof sequence === "number" &&
      Number.isSafeInteger(sequence) &&
      sequence >= 0
        ? Math.max(maximum, sequence)
        : maximum,
    0,
  );
  const snapshot: AgentRunSnapshot = {
    ...oldRun,
    id: run.runId,
    threadId: run.threadId,
    status,
    startedAt,
    lastSequence,
  };
  return {
    ...repo,
    agentKit: {
      ...previous,
      runs: [...runs.filter((entry) => entry.id !== run.runId), snapshot],
      activeRunIds: (previous.activeRunIds ?? []).filter(
        (id: string) => id !== run.runId,
      ),
      suggestions,
    },
  };
}

function mergeAgentKitEvents(
  existing: unknown,
  incoming: unknown,
  replacedRunIds: ReadonlySet<string> = new Set(),
  staleRunIds: ReadonlySet<string> = new Set(),
): unknown[] | undefined {
  if (!Array.isArray(existing) && !Array.isArray(incoming)) return undefined;
  const incomingEvents = Array.isArray(incoming)
    ? incoming.filter(
        (event) =>
          typeof event?.runId !== "string" || !staleRunIds.has(event.runId),
      )
    : [];
  const merged = Array.isArray(existing)
    ? existing.filter(
        (event) =>
          typeof event?.runId !== "string" || !replacedRunIds.has(event.runId),
      )
    : [];
  const positions = new Map<string, number>();
  merged.forEach((event, index) => {
    if (typeof event?.id === "string" && !positions.has(event.id)) {
      positions.set(event.id, index);
    }
  });
  for (const event of incomingEvents) {
    if (typeof event?.id !== "string") {
      merged.push(event);
      continue;
    }
    const index = positions.get(event.id);
    if (index === undefined) {
      positions.set(event.id, merged.length);
      merged.push(event);
    } else {
      merged[index] = event;
    }
  }

  const positionsByRun = new Map<string, number[]>();
  merged.forEach((event, index) => {
    if (typeof event?.runId !== "string") return;
    const runPositions = positionsByRun.get(event.runId) ?? [];
    runPositions.push(index);
    positionsByRun.set(event.runId, runPositions);
  });
  for (const runPositions of positionsByRun.values()) {
    const runEvents = runPositions.map((index, order) => ({
      event: merged[index],
      index,
      order,
      sequence:
        typeof merged[index]?.sequence === "number" &&
        Number.isFinite(merged[index].sequence)
          ? merged[index].sequence
          : Number.NaN,
      sequenceEnd: getAgentKitEventSequenceEnd(merged[index]),
    }));
    runEvents.sort((left, right) => {
      if (
        Number.isFinite(left.sequence) &&
        Number.isFinite(right.sequence) &&
        left.sequence !== right.sequence
      ) {
        return left.sequence - right.sequence;
      }
      return left.order - right.order;
    });
    let nextSequence = 1;
    for (const [
      order,
      { event, sequenceEnd, sequence },
    ] of runEvents.entries()) {
      const index = runPositions[order];
      if (index === undefined) continue;
      const span =
        Number.isSafeInteger(sequenceEnd) &&
        Number.isSafeInteger(sequence) &&
        (sequenceEnd as number) >= sequence
          ? (sequenceEnd as number) - sequence + 1
          : 1;
      if (event?.type === "x-agent-native.persisted-event-omission-range") {
        const payload =
          event.payload &&
          typeof event.payload === "object" &&
          !Array.isArray(event.payload)
            ? event.payload
            : {};
        merged[index] = {
          ...event,
          sequence: nextSequence,
          payload: {
            ...payload,
            lastSequence: nextSequence + span - 1,
          },
        };
      } else {
        merged[index] = { ...event, sequence: nextSequence };
      }
      nextSequence += span;
    }
  }
  return merged;
}

function mergeAgentKitEventSnapshotBatch(
  existing: unknown,
  incoming: unknown,
): unknown[] {
  const merged = Array.isArray(existing) ? [...existing] : [];
  const positions = new Map<string, number>();
  merged.forEach((event, index) => {
    if (typeof event?.id === "string" && !positions.has(event.id)) {
      positions.set(event.id, index);
    }
  });
  for (const event of Array.isArray(incoming) ? incoming : []) {
    if (typeof event?.id !== "string") {
      merged.push(event);
      continue;
    }
    const index = positions.get(event.id);
    if (index === undefined) {
      positions.set(event.id, merged.length);
      merged.push(event);
    } else {
      merged[index] = event;
    }
  }
  return merged
    .map((event, order) => ({
      event,
      order,
      sequence:
        typeof event?.sequence === "number" && Number.isFinite(event.sequence)
          ? event.sequence
          : Number.NaN,
    }))
    .sort((left, right) => {
      if (
        Number.isFinite(left.sequence) &&
        Number.isFinite(right.sequence) &&
        left.sequence !== right.sequence
      ) {
        return left.sequence - right.sequence;
      }
      return left.order - right.order;
    })
    .map(({ event }) => event);
}

const MAX_AGENT_NATIVE_PERSISTED_EVENT_OMISSION_RANGE = 256;

function getAgentKitEventSequence(event: unknown): number | undefined {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    return undefined;
  }
  const sequence = (event as Record<string, unknown>).sequence;
  return typeof sequence === "number" && Number.isSafeInteger(sequence)
    ? sequence
    : undefined;
}

function getAgentKitEventSequenceEnd(event: unknown): number | undefined {
  const sequence = getAgentKitEventSequence(event);
  if (sequence === undefined) return undefined;
  if (
    !event ||
    typeof event !== "object" ||
    (event as Record<string, unknown>).type !==
      "x-agent-native.persisted-event-omission-range"
  ) {
    return sequence;
  }
  const payload = (event as Record<string, unknown>).payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return undefined;
  }
  const lastSequence = (payload as Record<string, unknown>).lastSequence;
  return typeof lastSequence === "number" &&
    Number.isSafeInteger(lastSequence) &&
    lastSequence >= sequence &&
    lastSequence - sequence < MAX_AGENT_NATIVE_PERSISTED_EVENT_OMISSION_RANGE
    ? lastSequence
    : undefined;
}

function hasContiguousAgentKitEventCoverage(
  events: unknown[],
  runId: string,
  lastSequence: number,
  firstSequence = 1,
): boolean {
  const runEvents = events
    .filter(
      (event) =>
        event !== null &&
        typeof event === "object" &&
        !Array.isArray(event) &&
        (event as Record<string, unknown>).runId === runId,
    )
    .map((event, order) => ({
      event,
      order,
      sequence: getAgentKitEventSequence(event),
      sequenceEnd: getAgentKitEventSequenceEnd(event),
    }))
    .sort((left, right) => {
      if (
        left.sequence !== undefined &&
        right.sequence !== undefined &&
        left.sequence !== right.sequence
      ) {
        return left.sequence - right.sequence;
      }
      return left.order - right.order;
    });
  let nextSequence = firstSequence;
  for (const event of runEvents) {
    if (
      event.sequence !== nextSequence ||
      event.sequenceEnd === undefined ||
      event.sequenceEnd < event.sequence
    ) {
      return false;
    }
    nextSequence = event.sequenceEnd + 1;
  }
  return nextSequence === lastSequence + 1;
}

function mergeAgentKitFullEventSnapshot(
  existingEvents: unknown,
  incomingEvents: unknown,
  incomingRuns: unknown,
  committedSnapshots: unknown,
): unknown[] | undefined {
  if (!Array.isArray(incomingEvents)) return undefined;
  const previousEvents = Array.isArray(existingEvents) ? existingEvents : [];
  const incomingRunSequences = new Map<string, number>();
  for (const run of Array.isArray(incomingRuns) ? incomingRuns : []) {
    if (
      typeof run?.id === "string" &&
      typeof run.lastSequence === "number" &&
      Number.isSafeInteger(run.lastSequence) &&
      run.lastSequence >= 0
    ) {
      incomingRunSequences.set(run.id, run.lastSequence);
    }
  }
  const existingEventsByRun = new Map<string, unknown[]>();
  for (const event of previousEvents) {
    if (typeof event?.runId !== "string") continue;
    const events = existingEventsByRun.get(event.runId) ?? [];
    events.push(event);
    existingEventsByRun.set(event.runId, events);
  }
  const incomingEventsByRun = new Map<string, unknown[]>();
  for (const event of incomingEvents) {
    if (typeof event?.runId !== "string") continue;
    const events = incomingEventsByRun.get(event.runId) ?? [];
    events.push(event);
    incomingEventsByRun.set(event.runId, events);
  }

  const protectedRunIds = new Set<string>();
  if (
    committedSnapshots &&
    typeof committedSnapshots === "object" &&
    !Array.isArray(committedSnapshots)
  ) {
    for (const [runId, value] of Object.entries(committedSnapshots)) {
      if (!Array.isArray(value)) continue;
      const committedSequence = value.reduce((maxSequence, entry) => {
        const sequence = entry?.lastSequence;
        return typeof sequence === "number" &&
          Number.isSafeInteger(sequence) &&
          sequence >= 0
          ? Math.max(maxSequence, sequence)
          : maxSequence;
      }, -1);
      if (committedSequence < 0) continue;
      const runEvents = incomingEventsByRun.get(runId) ?? [];
      const incomingSequence = Math.max(
        incomingRunSequences.get(runId) ?? 0,
        ...runEvents.map((event) => getAgentKitEventSequenceEnd(event) ?? 0),
      );
      if (runEvents.length === 0 || incomingSequence <= committedSequence) {
        protectedRunIds.add(runId);
      }
    }
  }
  if (protectedRunIds.size === 0) return incomingEvents;

  const merged: unknown[] = [];
  const insertedProtectedRuns = new Set<string>();
  for (const event of incomingEvents) {
    const runId = event?.runId;
    if (typeof runId === "string" && protectedRunIds.has(runId)) {
      if (!insertedProtectedRuns.has(runId)) {
        merged.push(...(existingEventsByRun.get(runId) ?? []));
        insertedProtectedRuns.add(runId);
      }
      continue;
    }
    merged.push(event);
  }
  for (const runId of protectedRunIds) {
    if (insertedProtectedRuns.has(runId)) continue;
    merged.push(...(existingEventsByRun.get(runId) ?? []));
  }
  return merged;
}

type AgentKitEventRunSnapshotBatch = {
  runId: string;
  snapshotId: string;
  lastSequence: number;
  expectedEventCount: number;
  complete: boolean;
};

type PendingAgentKitEventRunSnapshot = Pick<
  AgentKitEventRunSnapshotBatch,
  "lastSequence" | "expectedEventCount"
> & { events: unknown[] };

type CommittedAgentKitEventRunSnapshot = Pick<
  AgentKitEventRunSnapshotBatch,
  "snapshotId" | "lastSequence" | "expectedEventCount"
>;

const MAX_PENDING_EVENT_RUN_SNAPSHOTS_PER_RUN = 2;
const MAX_COMMITTED_EVENT_RUN_SNAPSHOTS_PER_RUN = 8;

function mergeAgentKitEventRunSnapshots(input: {
  existingEvents: unknown;
  incomingEvents: unknown;
  existingWatermarks: Map<string, number>;
  existingRunSequences: Map<string, number>;
  incomingWatermarks: Map<string, number>;
  incomingReplacements: Map<string, number>;
  batches: Map<string, AgentKitEventRunSnapshotBatch>;
  existingPending: unknown;
  existingCommits: unknown;
}): {
  events: unknown[] | undefined;
  watermarks: Map<string, number>;
  pending: Record<string, Record<string, PendingAgentKitEventRunSnapshot>>;
  commits: Record<string, CommittedAgentKitEventRunSnapshot[]>;
} {
  const incomingEvents = Array.isArray(input.incomingEvents)
    ? input.incomingEvents
    : [];
  const batchedRunIds = new Set(input.batches.keys());
  const unbatchedEvents = Array.isArray(input.incomingEvents)
    ? incomingEvents.filter((event) => !batchedRunIds.has(event?.runId))
    : undefined;
  const previousEvents = Array.isArray(input.existingEvents)
    ? input.existingEvents
    : [];
  const commits: Record<string, CommittedAgentKitEventRunSnapshot[]> = {};
  if (
    input.existingCommits &&
    typeof input.existingCommits === "object" &&
    !Array.isArray(input.existingCommits)
  ) {
    for (const [runId, value] of Object.entries(input.existingCommits)) {
      if (!Array.isArray(value)) continue;
      const entries = value.flatMap((candidate) => {
        if (!candidate || typeof candidate !== "object") return [];
        const commit = candidate as Record<string, unknown>;
        if (
          typeof commit.snapshotId !== "string" ||
          typeof commit.lastSequence !== "number" ||
          !Number.isSafeInteger(commit.lastSequence) ||
          commit.lastSequence < 0 ||
          typeof commit.expectedEventCount !== "number" ||
          !Number.isSafeInteger(commit.expectedEventCount) ||
          commit.expectedEventCount < 1
        ) {
          return [];
        }
        return [
          {
            snapshotId: commit.snapshotId,
            lastSequence: commit.lastSequence,
            expectedEventCount: commit.expectedEventCount,
          },
        ];
      });
      if (entries.length > 0) {
        commits[runId] = entries.slice(
          -MAX_COMMITTED_EVENT_RUN_SNAPSHOTS_PER_RUN,
        );
      }
    }
  }
  const watermarks = new Map(input.existingWatermarks);
  const replacedRunIds = new Set<string>();
  const staleRunIds = new Set<string>();

  for (const [runId, lastSequence] of input.incomingWatermarks) {
    const storedWatermark = watermarks.get(runId);
    const storedRunSequence = input.existingRunSequences.get(runId);
    const hasCommittedSnapshot = (commits[runId]?.length ?? 0) > 0;
    const committedSequence = Math.max(
      0,
      ...(commits[runId] ?? []).map((entry) => entry.lastSequence),
    );
    const knownSequence = Math.max(
      storedWatermark ?? 0,
      storedRunSequence ?? 0,
      committedSequence,
    );
    if (!input.batches.has(runId) && lastSequence > knownSequence) {
      const incomingEvents = Array.isArray(input.incomingEvents)
        ? input.incomingEvents
        : [];
      const completeFromStart = hasContiguousAgentKitEventCoverage(
        incomingEvents,
        runId,
        lastSequence,
      );
      const nextChunk = hasContiguousAgentKitEventCoverage(
        incomingEvents,
        runId,
        lastSequence,
        knownSequence + 1,
      );
      if (!completeFromStart && !nextChunk) {
        throw new TypeError(
          "Agent chat event snapshot did not contain a contiguous sequence range.",
        );
      }
    }
    const hasKnownSequence =
      storedWatermark !== undefined ||
      storedRunSequence !== undefined ||
      hasCommittedSnapshot;
    const hasStoredEvents = previousEvents.some(
      (event) => event?.runId === runId,
    );
    if (
      (hasKnownSequence && lastSequence < knownSequence) ||
      (hasKnownSequence &&
        lastSequence === knownSequence &&
        !input.incomingReplacements.has(runId)) ||
      (hasCommittedSnapshot && lastSequence <= committedSequence)
    ) {
      staleRunIds.add(runId);
      continue;
    }
    if (
      input.incomingReplacements.has(runId) &&
      (hasKnownSequence || !hasStoredEvents)
    ) {
      replacedRunIds.add(runId);
    }
    watermarks.set(runId, Math.max(knownSequence, lastSequence));
  }

  let events = mergeAgentKitEvents(
    input.existingEvents,
    unbatchedEvents,
    replacedRunIds,
    staleRunIds,
  );
  const pending: Record<
    string,
    Record<string, PendingAgentKitEventRunSnapshot>
  > = {};
  if (
    input.existingPending &&
    typeof input.existingPending === "object" &&
    !Array.isArray(input.existingPending)
  ) {
    for (const [runId, value] of Object.entries(input.existingPending)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        continue;
      }
      const batches: Record<string, PendingAgentKitEventRunSnapshot> = {};
      for (const [snapshotId, candidate] of Object.entries(value)) {
        if (!candidate || typeof candidate !== "object") continue;
        const candidateRecord = candidate as Record<string, unknown>;
        if (
          Array.isArray(candidate) ||
          typeof candidateRecord.lastSequence !== "number" ||
          !Number.isSafeInteger(candidateRecord.lastSequence) ||
          candidateRecord.lastSequence < 0 ||
          typeof candidateRecord.expectedEventCount !== "number" ||
          !Number.isSafeInteger(candidateRecord.expectedEventCount) ||
          candidateRecord.expectedEventCount < 1 ||
          !Array.isArray(candidateRecord.events)
        ) {
          continue;
        }
        batches[snapshotId] = {
          lastSequence: candidateRecord.lastSequence,
          expectedEventCount: candidateRecord.expectedEventCount,
          events: candidateRecord.events.filter(
            (event) => event?.runId === runId,
          ),
        };
      }
      if (Object.keys(batches).length > 0) pending[runId] = batches;
    }
  }
  for (const [runId, batches] of Object.entries(pending)) {
    const committedSequence = Math.max(
      watermarks.get(runId) ?? 0,
      input.existingRunSequences.get(runId) ?? 0,
    );
    if (!watermarks.has(runId) && !input.existingRunSequences.has(runId)) {
      continue;
    }
    for (const [snapshotId, batch] of Object.entries(batches)) {
      const supersededByLegacySnapshot =
        (input.incomingWatermarks.get(runId) ?? -1) >= batch.lastSequence;
      if (
        batch.lastSequence < committedSequence ||
        supersededByLegacySnapshot
      ) {
        delete batches[snapshotId];
      }
    }
    if (Object.keys(batches).length === 0) delete pending[runId];
  }

  for (const [runId, batch] of input.batches) {
    const committed = commits[runId]?.find(
      (entry) => entry.snapshotId === batch.snapshotId,
    );
    if (committed) {
      if (
        committed.lastSequence !== batch.lastSequence ||
        committed.expectedEventCount !== batch.expectedEventCount
      ) {
        throw new TypeError("Agent chat event snapshot id was reused.");
      }
      continue;
    }

    const knownSequence = Math.max(
      watermarks.get(runId) ?? 0,
      input.existingRunSequences.get(runId) ?? 0,
    );
    const hasKnownSequence =
      watermarks.has(runId) || input.existingRunSequences.has(runId);
    const alreadyCommittedAtOrAfter = (commits[runId] ?? []).some(
      (entry) => entry.lastSequence >= batch.lastSequence,
    );
    if (
      hasKnownSequence &&
      (batch.lastSequence < knownSequence || alreadyCommittedAtOrAfter)
    ) {
      if (pending[runId]) {
        delete pending[runId][batch.snapshotId];
        if (Object.keys(pending[runId]).length === 0) delete pending[runId];
      }
      continue;
    }

    const current = pending[runId]?.[batch.snapshotId];
    const matchingCurrent =
      current?.lastSequence === batch.lastSequence &&
      current.expectedEventCount === batch.expectedEventCount;
    const batchEvents = incomingEvents.filter(
      (event) => event?.runId === runId,
    );
    const stagedEvents = mergeAgentKitEventSnapshotBatch(
      matchingCurrent ? current.events : [],
      batchEvents,
    );

    if (stagedEvents.length > batch.expectedEventCount) {
      throw new TypeError(
        "Agent chat event snapshot exceeded its event count.",
      );
    }
    if (batch.complete && stagedEvents.length < batch.expectedEventCount) {
      throw new TypeError(
        "Agent chat event snapshot ended before all events arrived.",
      );
    }

    if (stagedEvents.length === batch.expectedEventCount) {
      const lastEventSequence = stagedEvents.reduce<number>(
        (maximum, event) => {
          const sequence = getAgentKitEventSequenceEnd(event);
          return sequence !== undefined && sequence >= 0
            ? Math.max(maximum, sequence)
            : maximum;
        },
        0,
      );
      if (batch.lastSequence !== lastEventSequence) {
        throw new TypeError(
          `Agent chat event snapshot cursor ${batch.lastSequence} did not match its last event sequence ${lastEventSequence}.`,
        );
      }
      if (
        !hasContiguousAgentKitEventCoverage(
          stagedEvents,
          runId,
          batch.lastSequence,
        )
      ) {
        throw new TypeError(
          "Agent chat event snapshot did not include every sequence through its cursor.",
        );
      }
      events = mergeAgentKitEvents(events, stagedEvents, new Set([runId]));
      watermarks.set(runId, Math.max(knownSequence, batch.lastSequence));
      commits[runId] = [
        ...(commits[runId] ?? []).filter(
          (entry) => entry.snapshotId !== batch.snapshotId,
        ),
        {
          snapshotId: batch.snapshotId,
          lastSequence: batch.lastSequence,
          expectedEventCount: batch.expectedEventCount,
        },
      ].slice(-MAX_COMMITTED_EVENT_RUN_SNAPSHOTS_PER_RUN);
      if (pending[runId]) {
        for (const [snapshotId, pendingBatch] of Object.entries(
          pending[runId],
        )) {
          if (pendingBatch.lastSequence <= batch.lastSequence) {
            delete pending[runId][snapshotId];
          }
        }
        if (Object.keys(pending[runId]).length === 0) delete pending[runId];
      }
      continue;
    }

    const runPending = { ...(pending[runId] ?? {}) };
    if (!matchingCurrent) {
      while (
        Object.keys(runPending).length >=
        MAX_PENDING_EVENT_RUN_SNAPSHOTS_PER_RUN
      ) {
        const oldestSnapshotId = Object.keys(runPending)[0];
        if (oldestSnapshotId === undefined) break;
        delete runPending[oldestSnapshotId];
      }
    }
    runPending[batch.snapshotId] = {
      lastSequence: batch.lastSequence,
      expectedEventCount: batch.expectedEventCount,
      events: stagedEvents,
    };
    pending[runId] = runPending;
  }

  return { events, watermarks, pending, commits };
}

function mergeAgentKitAnnotations(
  existing: unknown,
  incoming: unknown,
  replaceMessageIds: ReadonlySet<string>,
  removalValuesByMessage: ReadonlyMap<string, ReadonlyMap<string, string>>,
  conditionalUpserts?: unknown,
  onConflict?: (conflict: ThreadAnnotationSnapshotConflict) => void,
): unknown[] | undefined {
  if (!Array.isArray(existing) && !Array.isArray(incoming)) return undefined;
  const annotationKey = (entry: any) => {
    const id = entry?.annotation?.id;
    return typeof id === "string"
      ? JSON.stringify(["id", id])
      : JSON.stringify(["value", entry]);
  };
  const merged = (Array.isArray(existing) ? existing : []).filter((entry) => {
    const messageId = entry?.messageId;
    if (replaceMessageIds.has(messageId)) return false;
    const removalValues = removalValuesByMessage.get(messageId);
    const baseline = removalValues?.get(annotationKey(entry));
    if (baseline === undefined) return true;
    if (JSON.stringify(entry) === baseline) return false;
    if (typeof messageId === "string") {
      const annotationId = entry?.annotation?.id;
      onConflict?.({
        messageId,
        ...(typeof annotationId === "string" ? { annotationId } : {}),
        operation: "remove",
      });
    }
    return true;
  });
  const positions = new Map<string, number>();
  merged.forEach((entry, index) => {
    if (typeof entry?.messageId !== "string") return;
    const key = JSON.stringify([entry.messageId, annotationKey(entry)]);
    if (!positions.has(key)) positions.set(key, index);
  });
  if (Array.isArray(conditionalUpserts)) {
    for (const update of conditionalUpserts) {
      if (
        !update ||
        typeof update !== "object" ||
        !update.entry ||
        typeof update.entry !== "object" ||
        Array.isArray(update.entry) ||
        (update.baseline !== null &&
          (!update.baseline ||
            typeof update.baseline !== "object" ||
            Array.isArray(update.baseline)))
      ) {
        continue;
      }
      const entry = update.entry;
      if (typeof entry.messageId !== "string") {
        merged.push(entry);
        continue;
      }
      const key = JSON.stringify([entry.messageId, annotationKey(entry)]);
      const index = positions.get(key);
      if (index === undefined) {
        if (update.baseline === null) {
          positions.set(key, merged.length);
          merged.push(entry);
        } else {
          const annotationId = entry.annotation?.id;
          onConflict?.({
            messageId: entry.messageId,
            ...(typeof annotationId === "string" ? { annotationId } : {}),
            operation: "upsert",
          });
        }
        continue;
      }
      if (JSON.stringify(merged[index]) === JSON.stringify(entry)) continue;
      if (
        update.baseline !== null &&
        JSON.stringify(merged[index]) === JSON.stringify(update.baseline)
      ) {
        merged[index] = entry;
      } else {
        const annotationId = entry.annotation?.id;
        onConflict?.({
          messageId: entry.messageId,
          ...(typeof annotationId === "string" ? { annotationId } : {}),
          operation: "upsert",
        });
      }
    }
  } else
    for (const entry of Array.isArray(incoming) ? incoming : []) {
      if (typeof entry?.messageId !== "string") {
        merged.push(entry);
        continue;
      }
      const key = JSON.stringify([entry.messageId, annotationKey(entry)]);
      const index = positions.get(key);
      if (index === undefined) {
        positions.set(key, merged.length);
        merged.push(entry);
      } else {
        merged[index] = entry;
      }
    }
  return merged;
}

function mergeAgentKitHistory(
  existing: unknown,
  incoming: unknown,
  promptRunIds: Map<string, string>,
  onAnnotationConflict?: (conflict: ThreadAnnotationSnapshotConflict) => void,
  trustedRunSequenceResetIds: ReadonlySet<string> = new Set(),
): unknown {
  const incomingIsRecord =
    incoming !== null &&
    typeof incoming === "object" &&
    !Array.isArray(incoming);
  if (!incomingIsRecord) return incoming ?? existing;
  const next = incoming as Record<string, unknown>;
  const existingIsRecord =
    existing !== null &&
    typeof existing === "object" &&
    !Array.isArray(existing);
  const snapshotDelta = next._snapshotDelta === true;
  const incomingEvents = Array.isArray(next.events) ? next.events : [];
  for (const event of incomingEvents) {
    if (
      event?.type === "x-agent-native.persisted-event-omission-range" &&
      getAgentKitEventSequenceEnd(event) === undefined
    ) {
      throw new TypeError(
        `Agent chat persisted omission ranges must cover at most ${MAX_AGENT_NATIVE_PERSISTED_EVENT_OMISSION_RANGE} event sequences.`,
      );
    }
  }
  const incomingEventRunIds = new Set(
    incomingEvents.flatMap((event) =>
      typeof event?.runId === "string" ? [event.runId] : [],
    ),
  );
  const incomingRunStarts = new Set(
    incomingEvents.flatMap((event) =>
      typeof event?.runId === "string" && event.sequence === 1
        ? [event.runId]
        : [],
    ),
  );
  const incomingEventSequences = new Map<string, number>();
  for (const event of incomingEvents) {
    if (typeof event?.runId !== "string") {
      continue;
    }
    const sequenceEnd = getAgentKitEventSequenceEnd(event);
    if (sequenceEnd === undefined || sequenceEnd < 0) continue;
    incomingEventSequences.set(
      event.runId,
      Math.max(incomingEventSequences.get(event.runId) ?? 0, sequenceEnd),
    );
  }
  const eventRunSnapshotBatches = new Map<
    string,
    AgentKitEventRunSnapshotBatch
  >();
  for (const batch of Array.isArray(next.eventRunSnapshotBatches)
    ? next.eventRunSnapshotBatches
    : []) {
    if (
      typeof batch?.runId === "string" &&
      typeof batch.snapshotId === "string" &&
      batch.snapshotId.length > 0 &&
      typeof batch.lastSequence === "number" &&
      Number.isSafeInteger(batch.lastSequence) &&
      batch.lastSequence >= 0 &&
      typeof batch.expectedEventCount === "number" &&
      Number.isSafeInteger(batch.expectedEventCount) &&
      batch.expectedEventCount > 0 &&
      typeof batch.complete === "boolean" &&
      incomingEventRunIds.has(batch.runId)
    ) {
      eventRunSnapshotBatches.set(batch.runId, {
        runId: batch.runId,
        snapshotId: batch.snapshotId,
        lastSequence: batch.lastSequence,
        expectedEventCount: batch.expectedEventCount,
        complete: batch.complete,
      });
    }
  }
  const eventRunSnapshotWatermarks = new Map<string, number>();
  for (const [runId, lastSequence] of incomingEventSequences) {
    if (incomingEventRunIds.has(runId) && !eventRunSnapshotBatches.has(runId)) {
      eventRunSnapshotWatermarks.set(runId, lastSequence);
    }
  }
  const eventRunReplacements = new Map<string, number>();
  for (const replacement of Array.isArray(next.eventRunReplacements)
    ? next.eventRunReplacements
    : []) {
    const eventSequence =
      typeof replacement?.runId === "string"
        ? incomingEventSequences.get(replacement.runId)
        : undefined;
    if (
      typeof replacement?.runId === "string" &&
      incomingRunStarts.has(replacement.runId) &&
      typeof replacement.lastSequence === "number" &&
      Number.isSafeInteger(replacement.lastSequence) &&
      replacement.lastSequence >= 1 &&
      eventSequence === replacement.lastSequence &&
      hasContiguousAgentKitEventCoverage(
        incomingEvents,
        replacement.runId,
        replacement.lastSequence,
      ) &&
      !eventRunSnapshotBatches.has(replacement.runId)
    ) {
      eventRunReplacements.set(
        replacement.runId,
        Math.max(
          eventRunReplacements.get(replacement.runId) ?? 0,
          replacement.lastSequence,
        ),
      );
    }
  }
  for (const [runId, lastSequence] of eventRunReplacements) {
    eventRunSnapshotWatermarks.set(
      runId,
      Math.max(eventRunSnapshotWatermarks.get(runId) ?? 0, lastSequence),
    );
  }
  const annotationMessageIdsToReplace = new Set<string>();
  const annotationRemovalValuesByMessage = new Map<
    string,
    Map<string, string>
  >();
  for (const replacement of Array.isArray(next.annotationMessageIdsToReplace)
    ? next.annotationMessageIdsToReplace
    : []) {
    if (typeof replacement === "string") {
      annotationMessageIdsToReplace.add(replacement);
      continue;
    }
    if (
      !replacement ||
      typeof replacement !== "object" ||
      typeof replacement.messageId !== "string" ||
      !Array.isArray(replacement.annotationsToRemove)
    ) {
      continue;
    }
    const removalValues = new Map<string, string>();
    for (const removal of replacement.annotationsToRemove) {
      if (
        !removal ||
        typeof removal !== "object" ||
        typeof removal.key !== "string" ||
        !removal.baseline ||
        typeof removal.baseline !== "object" ||
        Array.isArray(removal.baseline)
      ) {
        continue;
      }
      const baseline = JSON.stringify(removal.baseline);
      if (typeof baseline === "string") {
        removalValues.set(removal.key, baseline);
      }
    }
    if (removalValues.size > 0) {
      annotationRemovalValuesByMessage.set(
        replacement.messageId,
        removalValues,
      );
    }
  }
  if (!existingIsRecord) {
    const initial = { ...next };
    delete initial._eventRunWatermarks;
    if (snapshotDelta) {
      if (Array.isArray(initial.messages) && initial.messages.length === 0) {
        delete initial.messages;
      }
      const eventSnapshot = mergeAgentKitEventRunSnapshots({
        existingEvents: undefined,
        incomingEvents: next.events,
        existingWatermarks: new Map(),
        existingRunSequences: new Map(),
        incomingWatermarks: eventRunSnapshotWatermarks,
        incomingReplacements: eventRunReplacements,
        batches: eventRunSnapshotBatches,
        existingPending: undefined,
        existingCommits: undefined,
      });
      if (eventSnapshot.events) initial.events = eventSnapshot.events;
      if (eventSnapshot.watermarks.size > 0) {
        initial._eventRunWatermarks = Object.fromEntries(
          eventSnapshot.watermarks,
        );
      }
      if (Object.keys(eventSnapshot.pending).length > 0) {
        initial._pendingEventRunSnapshots = eventSnapshot.pending;
      } else {
        delete initial._pendingEventRunSnapshots;
      }
      if (Object.keys(eventSnapshot.commits).length > 0) {
        initial._eventRunSnapshotCommits = eventSnapshot.commits;
      } else {
        delete initial._eventRunSnapshotCommits;
      }
      const annotations = mergeAgentKitAnnotations(
        undefined,
        next.annotations,
        annotationMessageIdsToReplace,
        annotationRemovalValuesByMessage,
        next.annotationUpserts,
        onAnnotationConflict,
      );
      if (annotations) initial.annotations = annotations;
    }
    delete initial._snapshotDelta;
    delete initial.eventRunReplacements;
    delete initial.eventRunSnapshotWatermarks;
    delete initial.eventRunSnapshotBatches;
    delete initial.annotationMessageIdsToReplace;
    delete initial.annotationUpserts;
    return initial;
  }
  const previous = existing as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...previous, ...next };
  const runs = new Map<string, AgentRunSnapshot>();
  for (const run of [
    ...(Array.isArray(next.runs) ? next.runs : []),
    ...(Array.isArray(previous.runs) ? previous.runs : []),
  ]) {
    if (typeof run?.id !== "string") continue;
    const newer = runs.get(run.id);
    if (!newer) {
      runs.set(run.id, run);
      continue;
    }
    const trustedReset =
      trustedRunSequenceResetIds.has(run.id) && newer.lastSequence === 0;
    const richer = trustedReset
      ? newer
      : newer.lastSequence >= run.lastSequence
        ? newer
        : run;
    const statusRun = trustedReset
      ? newer
      : run.lastSequence > newer.lastSequence
        ? run
        : newer.lastSequence > run.lastSequence
          ? newer
          : isTerminalRunStatus(run.status)
            ? run
            : newer;
    runs.set(run.id, {
      ...run,
      ...newer,
      ...richer,
      metadata: { ...run.metadata, ...newer.metadata, ...richer.metadata },
      lastSequence: trustedReset
        ? newer.lastSequence
        : Math.max(newer.lastSequence, run.lastSequence),
      status: statusRun.status,
    });
  }
  if (runs.size > 0) {
    merged.runs = [...runs.values()];
    const latest = latestSnapshotRun(merged.runs);
    const incomingLatest = latestSnapshotRun(next.runs);
    const previousLatest = latestSnapshotRun(previous.runs);
    const incomingLatestCompleted = incomingLatest?.status === "completed";
    const incomingLatestIsMergedLatest =
      incomingLatest?.id === latest?.id && incomingLatestCompleted;
    const newLatestRunCompletion =
      incomingLatestIsMergedLatest && latest?.id !== previousLatest?.id;
    const latestRunJustCompleted =
      incomingLatestIsMergedLatest &&
      incomingLatest !== undefined &&
      latest !== undefined &&
      previousLatest !== undefined &&
      previousLatest.id === latest.id &&
      previousLatest.status !== "completed" &&
      Number.isSafeInteger(incomingLatest.lastSequence) &&
      incomingLatest.lastSequence >= 0 &&
      Number.isSafeInteger(previousLatest.lastSequence) &&
      previousLatest.lastSequence >= 0 &&
      incomingLatest.lastSequence >= previousLatest.lastSequence;
    const sameCompletedRunAdvanced =
      incomingLatestIsMergedLatest &&
      incomingLatest !== undefined &&
      latest !== undefined &&
      previousLatest !== undefined &&
      incomingLatest.id === latest.id &&
      previousLatest.id === latest.id &&
      previousLatest.status === "completed" &&
      Number.isSafeInteger(incomingLatest.lastSequence) &&
      incomingLatest.lastSequence >= 0 &&
      Number.isSafeInteger(previousLatest.lastSequence) &&
      previousLatest.lastSequence >= 0 &&
      incomingLatest.lastSequence > previousLatest.lastSequence;
    const incomingSuggestionsAreCurrent =
      Object.prototype.hasOwnProperty.call(next, "suggestions") &&
      (newLatestRunCompletion ||
        latestRunJustCompleted ||
        sameCompletedRunAdvanced);
    if (latest?.status !== "completed") {
      merged.suggestions = [];
    } else if (incomingSuggestionsAreCurrent) {
      merged.suggestions = next.suggestions;
    } else if (
      previousLatest !== undefined &&
      latest.id === previousLatest.id &&
      previousLatest.status === "completed"
    ) {
      if (Object.prototype.hasOwnProperty.call(previous, "suggestions")) {
        merged.suggestions = previous.suggestions;
      } else {
        delete merged.suggestions;
      }
    } else {
      merged.suggestions = [];
    }
    if (Array.isArray(merged.suggestions)) {
      merged.suggestions = merged.suggestions.filter(
        (suggestion: any) => suggestion?.runId === latest?.id,
      );
    }
    const activeRunIds = new Set([
      ...(Array.isArray(previous.activeRunIds) ? previous.activeRunIds : []),
      ...(Array.isArray(next.activeRunIds) ? next.activeRunIds : []),
    ]);
    merged.activeRunIds = [...activeRunIds].filter(
      (id) =>
        !["completed", "failed", "cancelled"].includes(
          runs.get(id)?.status ?? "",
        ),
    );
  }
  const existingMessageRunIds = snapshotMessageRunIds(previous);
  const incomingMessageRunIds = snapshotMessageRunIds(next);
  for (const [key, kind] of [
    ["messages", "message"],
    ["toolCalls", "toolCall"],
    ["widgets", "widget"],
  ] as const) {
    const entries = mergeAgentKitHistoryArray(
      previous[key],
      next[key],
      kind,
      existingMessageRunIds,
      incomingMessageRunIds,
      promptRunIds,
      previous.runs,
      next.runs,
    );
    if (entries) merged[key] = entries;
  }
  if (
    snapshotDelta &&
    Array.isArray(next.messages) &&
    next.messages.length === 0 &&
    !Array.isArray(previous.messages)
  ) {
    delete merged.messages;
  }
  if (snapshotDelta) {
    const previousWatermarks = new Map<string, number>();
    const previousWatermarkRecord = previous._eventRunWatermarks;
    if (
      previousWatermarkRecord &&
      typeof previousWatermarkRecord === "object" &&
      !Array.isArray(previousWatermarkRecord)
    ) {
      for (const [runId, value] of Object.entries(previousWatermarkRecord)) {
        if (
          typeof value === "number" &&
          Number.isSafeInteger(value) &&
          value >= 0
        ) {
          previousWatermarks.set(runId, value);
        }
      }
    }
    const previousRunSequences = new Map<string, number>();
    for (const run of Array.isArray(previous.runs) ? previous.runs : []) {
      if (
        typeof run?.id === "string" &&
        typeof run.lastSequence === "number" &&
        Number.isSafeInteger(run.lastSequence) &&
        run.lastSequence >= 0
      ) {
        previousRunSequences.set(run.id, run.lastSequence);
      }
    }
    const eventSnapshot = mergeAgentKitEventRunSnapshots({
      existingEvents: previous.events,
      incomingEvents: next.events,
      existingWatermarks: previousWatermarks,
      existingRunSequences: previousRunSequences,
      incomingWatermarks: eventRunSnapshotWatermarks,
      incomingReplacements: eventRunReplacements,
      batches: eventRunSnapshotBatches,
      existingPending: previous._pendingEventRunSnapshots,
      existingCommits: previous._eventRunSnapshotCommits,
    });
    if (eventSnapshot.events) merged.events = eventSnapshot.events;
    delete merged._eventRunWatermarks;
    if (eventSnapshot.watermarks.size > 0) {
      merged._eventRunWatermarks = Object.fromEntries(eventSnapshot.watermarks);
    }
    if (Object.keys(eventSnapshot.pending).length > 0) {
      merged._pendingEventRunSnapshots = eventSnapshot.pending;
    } else {
      delete merged._pendingEventRunSnapshots;
    }
    if (Object.keys(eventSnapshot.commits).length > 0) {
      merged._eventRunSnapshotCommits = eventSnapshot.commits;
    } else {
      delete merged._eventRunSnapshotCommits;
    }
  } else {
    const events = mergeAgentKitFullEventSnapshot(
      previous.events,
      next.events,
      next.runs,
      previous._eventRunSnapshotCommits,
    );
    if (events) merged.events = events;
    if (previous._eventRunWatermarks === undefined) {
      delete merged._eventRunWatermarks;
    } else {
      merged._eventRunWatermarks = previous._eventRunWatermarks;
    }
  }
  const messages = removeSupersededAgentKitMessagePrefixes(
    merged.messages,
    merged,
    previous,
    next,
  );
  if (messages) merged.messages = messages;
  delete merged._snapshotDelta;
  delete merged.eventRunReplacements;
  delete merged.eventRunSnapshotWatermarks;
  delete merged.eventRunSnapshotBatches;
  if (
    snapshotDelta ||
    annotationMessageIdsToReplace.size > 0 ||
    annotationRemovalValuesByMessage.size > 0
  ) {
    const annotations = mergeAgentKitAnnotations(
      previous.annotations,
      next.annotations,
      annotationMessageIdsToReplace,
      annotationRemovalValuesByMessage,
      next.annotationUpserts,
      onAnnotationConflict,
    );
    if (annotations) merged.annotations = annotations;
  } else if (Array.isArray(next.annotations)) {
    merged.annotations = next.annotations;
  }
  delete merged.annotationMessageIdsToReplace;
  delete merged.annotationUpserts;
  return merged;
}

function pruneClaimedQueuedMessages(repo: any): any {
  if (!Array.isArray(repo?.queuedMessages)) return repo;
  const claimed = new Set(claimedQueuedMessageIds(repo));
  if (claimed.size === 0) return repo;
  return {
    ...repo,
    queuedMessages: repo.queuedMessages.filter(
      (message: any) =>
        typeof message?.id !== "string" || !claimed.has(message.id),
    ),
  };
}

function privateActionName(
  record: Record<string, unknown>,
  names: ReadonlySet<string>,
): string | null {
  const candidates = [
    record.toolName,
    record.name,
    record.action,
    (record.toolCall as Record<string, unknown> | null | undefined)?.name,
    (record.invocation as Record<string, unknown> | null | undefined)?.action,
  ];
  return (
    candidates.find(
      (candidate): candidate is string =>
        typeof candidate === "string" && names.has(candidate),
    ) ?? null
  );
}

function collectPrivateSnapshotContext(
  value: unknown,
  actionNames: ReadonlySet<string>,
  runIds: Set<string>,
  messageIds: Set<string>,
  foundPrivateContent: { value: boolean },
  inheritedRunId?: string,
  inheritedMessageId?: string,
): void {
  if (Array.isArray(value)) {
    for (const entry of value) {
      collectPrivateSnapshotContext(
        entry,
        actionNames,
        runIds,
        messageIds,
        foundPrivateContent,
        inheritedRunId,
        inheritedMessageId,
      );
    }
    return;
  }
  if (!value || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  const runId =
    (typeof record.runId === "string" && record.runId) || inheritedRunId;
  const messageId =
    (record.role === "assistant" && typeof record.id === "string"
      ? record.id
      : undefined) ??
    (typeof record.messageId === "string" ? record.messageId : undefined) ??
    inheritedMessageId;
  if (
    privateActionName(record, actionNames) ||
    record.omitFromPersistedHistory === true
  ) {
    foundPrivateContent.value = true;
    if (runId) runIds.add(runId);
    const identifiedMessageId =
      messageId ??
      (record.message as Record<string, unknown> | null | undefined)?.id ??
      (record.toolCall as Record<string, unknown> | null | undefined)
        ?.messageId;
    if (typeof identifiedMessageId === "string") {
      messageIds.add(identifiedMessageId);
    }
  }
  for (const child of Object.values(record)) {
    collectPrivateSnapshotContext(
      child,
      actionNames,
      runIds,
      messageIds,
      foundPrivateContent,
      runId,
      messageId,
    );
  }
}

function omitPrivateSnapshotContent(
  value: unknown,
  privateRunIds: ReadonlySet<string>,
  privateMessageIds: ReadonlySet<string>,
  actionNames: ReadonlySet<string>,
  rootMessages: ReadonlySet<unknown>,
  inheritedPrivate = false,
): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) =>
      omitPrivateSnapshotContent(
        entry,
        privateRunIds,
        privateMessageIds,
        actionNames,
        rootMessages,
        inheritedPrivate,
      ),
    );
  }
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const privateMessage =
    typeof record.id === "string" && privateMessageIds.has(record.id);
  const metadata = record.metadata as
    | Record<string, unknown>
    | null
    | undefined;
  const custom = metadata?.custom as Record<string, unknown> | null | undefined;
  const privateRun =
    (typeof record.runId === "string" && privateRunIds.has(record.runId)) ||
    (typeof metadata?.runId === "string" &&
      privateRunIds.has(metadata.runId)) ||
    (typeof custom?.runId === "string" && privateRunIds.has(custom.runId)) ||
    (typeof record.id === "string" && privateRunIds.has(record.id)) ||
    inheritedPrivate ||
    privateMessage ||
    record.omitFromPersistedHistory === true ||
    privateActionName(record, actionNames) !== null;
  if (!privateRun) {
    return Object.fromEntries(
      Object.entries(record).map(([key, child]) => [
        key,
        omitPrivateSnapshotContent(
          child,
          privateRunIds,
          privateMessageIds,
          actionNames,
          rootMessages,
          false,
        ),
      ]),
    );
  }
  const assistant = record.role === "assistant" && rootMessages.has(record);
  const content = assistant
    ? privateSnapshotAssistantText(record.content, actionNames)
    : [];
  const projectedRunId = record.runId ?? metadata?.runId ?? custom?.runId;
  const turnId = assistant ? turnIdOf(record) : undefined;
  const foldedRunIds = assistant ? foldedRunIdsOf(record) : [];
  const continued = assistant && custom?.continued === true;
  return {
    ...Object.fromEntries(
      Object.entries(record)
        .filter(([key]) => PRIVATE_SNAPSHOT_IDENTITY_FIELDS.has(key))
        .map(([key, child]) => [
          key,
          omitPrivateSnapshotContent(
            child,
            privateRunIds,
            privateMessageIds,
            actionNames,
            rootMessages,
            true,
          ),
        ]),
    ),
    ...(typeof record.runId !== "string" &&
    typeof (metadata?.runId ?? custom?.runId) === "string"
      ? { runId: metadata?.runId ?? custom?.runId }
      : {}),
    ...(content.length > 0 ? { content } : {}),
    ...(assistant
      ? {
          metadata: {
            ...(typeof projectedRunId === "string"
              ? { runId: projectedRunId }
              : {}),
            ...(turnId || foldedRunIds.length > 0 || continued
              ? {
                  custom: {
                    ...(turnId ? { turnId } : {}),
                    ...(foldedRunIds.length > 0 ? { foldedRunIds } : {}),
                    ...(continued ? { continued: true } : {}),
                  },
                }
              : {}),
          },
        }
      : {}),
    ...privateOmissionRangeSpan(record),
    omitFromPersistedHistory: true,
  };
}

function privateSnapshotAssistantText(
  content: unknown,
  actionNames: ReadonlySet<string>,
): ContentPart[] {
  if (!Array.isArray(content)) return [];
  return content.flatMap((part: unknown) => {
    if (!part || typeof part !== "object") return [];
    const record = part as Record<string, unknown>;
    return record.type === "text" &&
      typeof record.text === "string" &&
      record.omitFromPersistedHistory !== true &&
      privateActionName(record, actionNames) === null
      ? [{ type: "text", text: record.text, omitFromModelHistory: true }]
      : [];
  });
}

function privateOmissionRangeSpan(
  record: Record<string, unknown>,
): { payload: { lastSequence: number } } | Record<string, never> {
  if (record.type !== "x-agent-native.persisted-event-omission-range") {
    return {};
  }
  const payload = record.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {};
  }
  const lastSequence = (payload as Record<string, unknown>).lastSequence;
  return typeof lastSequence === "number" && Number.isSafeInteger(lastSequence)
    ? { payload: { lastSequence } }
    : {};
}

function collectPrivateSnapshotContextForRepos(
  repos: readonly unknown[],
  actionNames: ReadonlySet<string>,
): {
  runIds: Set<string>;
  messageIds: Set<string>;
  foundPrivateContent: boolean;
} {
  const privateRunIds = new Set<string>();
  const privateMessageIds = new Set<string>();
  const foundPrivateContent = { value: false };
  for (const candidate of repos) {
    collectPrivateSnapshotContext(
      candidate,
      actionNames,
      privateRunIds,
      privateMessageIds,
      foundPrivateContent,
    );
  }
  for (const candidate of repos) {
    const record = candidate as {
      agentKit?: unknown;
      messages?: unknown;
    } | null;
    for (const [messageId, runId] of snapshotMessageRunIds(record?.agentKit)) {
      if (privateRunIds.has(runId)) privateMessageIds.add(messageId);
    }
    for (const entry of Array.isArray(record?.messages)
      ? record.messages
      : []) {
      const message = entry?.message ?? entry;
      if (
        message?.role === "assistant" &&
        typeof message.id === "string" &&
        foldedRunIdsOf(message).some((id) => privateRunIds.has(id))
      ) {
        privateMessageIds.add(message.id);
      }
    }
  }
  return {
    runIds: privateRunIds,
    messageIds: privateMessageIds,
    foundPrivateContent: foundPrivateContent.value,
  };
}

/** True when a snapshot contains a marked private action or its redacted turn. */
export function hasPrivateActionHistory(
  repo: unknown,
  actionNames: ReadonlySet<string>,
  relatedRepos: readonly unknown[] = [],
): boolean {
  return collectPrivateSnapshotContextForRepos(
    [repo, ...relatedRepos],
    actionNames,
  ).foundPrivateContent;
}

/** Whether each private run is represented by an assistant message in the projection. */
export function hasPrivateRunProjections(
  repo: unknown,
  privateRunIds: readonly string[],
): boolean {
  if (!repo || typeof repo !== "object") return false;
  const record = repo as Record<string, unknown>;
  if (!Array.isArray(record.messages)) return false;
  const messageRuns = snapshotMessageRunIds(record.agentKit);
  const projected = new Set<string>();
  for (const entry of record.messages) {
    if (!entry || typeof entry !== "object") continue;
    const outer = entry as Record<string, unknown>;
    const value = outer.message ?? entry;
    if (!value || typeof value !== "object") continue;
    const message = value as Record<string, unknown>;
    if (message.role !== "assistant") continue;
    const metadata =
      message.metadata && typeof message.metadata === "object"
        ? (message.metadata as Record<string, unknown>)
        : undefined;
    const custom =
      metadata?.custom && typeof metadata.custom === "object"
        ? (metadata.custom as Record<string, unknown>)
        : undefined;
    const runId =
      message.runId ??
      metadata?.runId ??
      custom?.runId ??
      (typeof message.id === "string"
        ? messageRuns.get(message.id)
        : undefined);
    if (typeof runId === "string") projected.add(runId);
    if (typeof message.id === "string") {
      for (const foldedRunId of foldedRunIdsOf(message))
        projected.add(foldedRunId);
    }
  }
  return privateRunIds.every((id) => projected.has(id));
}

/** Redacts client snapshots for private actions before a route can store them. */
export function sanitizeThreadDataForPrivateActions(
  repo: unknown,
  actionNames: ReadonlySet<string>,
  relatedRepos: readonly unknown[] = [],
): unknown {
  const context = collectPrivateSnapshotContextForRepos(
    [repo, ...relatedRepos],
    actionNames,
  );
  if (!context.foundPrivateContent) return repo;
  const messages = (repo as { messages?: unknown } | null)?.messages;
  return omitPrivateSnapshotContent(
    repo,
    context.runIds,
    context.messageIds,
    actionNames,
    new Set<unknown>(
      Array.isArray(messages) ? messages.map(getStoredMessage) : [],
    ),
  );
}

export function mergeThreadDataForClientSave(
  existingRepo: any,
  incomingRepo: any,
  options: MergeThreadDataOptions = {},
) {
  const preserveExistingQueuedMessages =
    options.preserveExistingQueuedMessages ?? true;
  const preserveExistingTopLevelKeys =
    options.preserveExistingTopLevelKeys ?? true;
  let existingNormalized = normalizeThreadRepository(existingRepo);
  let incomingNormalized = normalizeThreadRepository(incomingRepo);
  if (options.privateActionNames?.size) {
    existingNormalized = sanitizeThreadDataForPrivateActions(
      existingNormalized,
      options.privateActionNames,
      [incomingNormalized],
    );
    incomingNormalized = sanitizeThreadDataForPrivateActions(
      incomingNormalized,
      options.privateActionNames,
      [existingNormalized],
    );
  }
  const merged =
    incomingNormalized && typeof incomingNormalized === "object"
      ? { ...incomingNormalized }
      : {};
  if (
    preserveExistingTopLevelKeys &&
    existingNormalized &&
    typeof existingNormalized === "object"
  ) {
    for (const [key, value] of Object.entries(existingNormalized)) {
      if (key === "messages" || key === "headId" || key === "queuedMessages") {
        continue;
      }
      if (!(key in merged)) {
        merged[key] = value;
      }
    }
  }
  // Queue mutations own the queue; a submitted-message marker can remove its
  // matching row. Other saves carry a queue they read earlier, and letting
  // that copy win drops a promotion claim or an append that landed in between.
  if (preserveExistingQueuedMessages) {
    if (existingNormalized?.queuedMessages !== undefined) {
      merged.queuedMessages = existingNormalized.queuedMessages;
    } else {
      delete merged.queuedMessages;
    }
  }

  const promptRunIds = submittedPromptRunIds(
    existingNormalized?.messages,
    incomingNormalized?.messages,
  );
  if (merged.agentKit !== undefined) {
    merged.agentKit = mergeAgentKitHistory(
      existingNormalized?.agentKit,
      merged.agentKit,
      promptRunIds,
      options.onAnnotationConflict,
      options.trustedRunSequenceResetIds,
    );
  }

  const existingMessages = Array.isArray(existingNormalized?.messages)
    ? existingNormalized.messages
    : null;
  const incomingMessages = Array.isArray(merged.messages)
    ? merged.messages
    : null;
  if (!existingMessages || !incomingMessages) {
    return pruneClaimedQueuedMessages(merged);
  }

  // The chat UI saves its replies under AgentKit ids with no runId; only the
  // AgentKit events tie them to the run the server folded under its own id.
  const eventRunIds = snapshotMessageRunIds(merged.agentKit);
  const incomingKeySets: MessageIdentityKeySet[] = incomingMessages.map(
    (entry: unknown) =>
      messageIdentityKeySet(getStoredMessage(entry), eventRunIds),
  );
  const usedIncoming = new Set<number>();
  const nextMessages: any[] = [];
  const idRewrites = new Map<string, string>();

  // A message that keeps its own id owns the incoming copy with that id; a
  // run or turn match is weaker and must not take it from the message itself.
  const incomingByOwnId = new Map<number, number>();
  existingMessages.forEach((entry: unknown, existingIndex: number) => {
    const existingMessage = getStoredMessage(entry);
    const id = messageId(existingMessage);
    if (
      !id ||
      (existingMessage?.role === "assistant" &&
        messageContentIsEmpty(existingMessage.content))
    ) {
      return;
    }
    const incomingIndex = incomingKeySets.findIndex(
      (keys, index) =>
        !usedIncoming.has(index) && keys.strong.includes(`id:${id}`),
    );
    if (incomingIndex === -1) return;
    usedIncoming.add(incomingIndex);
    incomingByOwnId.set(existingIndex, incomingIndex);
  });

  for (
    let existingIndex = 0;
    existingIndex < existingMessages.length;
    existingIndex++
  ) {
    const existingEntry = existingMessages[existingIndex];
    const existingMessage = getStoredMessage(existingEntry);
    if (
      existingMessage?.role === "assistant" &&
      messageContentIsEmpty(existingMessage.content)
    ) {
      continue;
    }

    const existingKeys = messageIdentityKeySet(existingMessage, eventRunIds);
    const incomingIndex =
      incomingByOwnId.get(existingIndex) ??
      findRankedIdentityMatch(
        existingKeys,
        incomingKeySets,
        usedIncoming,
        existingIndex,
      );

    if (incomingIndex === -1) {
      nextMessages.push(existingEntry);
      continue;
    }

    usedIncoming.add(incomingIndex);
    const incomingEntry = incomingMessages[incomingIndex];
    const chosen = chooseMergedMessageEntry(existingEntry, incomingEntry);
    const existingId = messageId(getStoredMessage(existingEntry));
    const chosenId = messageId(getStoredMessage(chosen));
    if (existingId && chosenId && existingId !== chosenId) {
      idRewrites.set(existingId, chosenId);
    }
    nextMessages.push(chosen);
  }

  for (let index = 0; index < incomingMessages.length; index++) {
    if (usedIncoming.has(index)) continue;
    const incomingMessage = getStoredMessage(incomingMessages[index]);
    if (
      incomingMessage?.role === "assistant" &&
      messageContentIsEmpty(incomingMessage.content)
    ) {
      continue;
    }
    nextMessages.push(incomingMessages[index]);
  }

  // One reply per run: the server's folded reply carries the run in its
  // metadata, and the chat UI's own copy of it (saved under an AgentKit id,
  // tied to the run only by events) is dropped wherever both ended up stored.
  const serverReplyRuns = new Set<string>();
  for (const entry of nextMessages) {
    const message = getStoredMessage(entry);
    const runId =
      message?.role === "assistant" ? getMessageRunId(message) : null;
    if (runId) serverReplyRuns.add(runId);
  }
  const runAt = replyRunIdAt(
    nextMessages,
    [eventRunIds, snapshotMessageRunIds(existingNormalized?.agentKit)],
    promptRunIds,
  );
  const keptMessages = nextMessages.filter((entry, index) => {
    if (isSupersededInFlightReply(nextMessages, index, runAt)) return false;
    const message = getStoredMessage(entry);
    if (message?.role !== "assistant" || getMessageRunId(message)) return true;
    const runId =
      typeof message.id === "string" ? eventRunIds.get(message.id) : undefined;
    if (!runId || !serverReplyRuns.has(runId)) return true;
    const kept = nextMessages.find((candidate) => {
      const other = getStoredMessage(candidate);
      return other?.role === "assistant" && getMessageRunId(other) === runId;
    });
    const keptId = messageId(getStoredMessage(kept));
    const droppedId = messageId(message);
    if (keptId && droppedId) idRewrites.set(droppedId, keptId);
    return false;
  });

  merged.messages = keptMessages.map((entry) =>
    rewriteEntryParentId(entry, idRewrites),
  );
  const normalizedMerged = normalizeThreadRepository(
    pruneClaimedQueuedMessages(merged),
  );
  normalizedMerged.headId = chooseMergedHeadId(
    existingNormalized,
    incomingNormalized,
    normalizedMerged,
  );
  const previousUser = latestStoredUser(existingNormalized);
  const mergedUser = latestStoredUser(normalizedMerged);
  const previousUserId = messageId(previousUser);
  if (
    mergedUser &&
    messageId(mergedUser) !==
      (idRewrites.get(previousUserId ?? "") ?? previousUserId)
  ) {
    return clearThreadSuggestions(normalizedMerged);
  }
  return normalizedMerged;
}

function escapeAttachmentAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function unwrapTextAttachmentEnvelope(text: string): string {
  const match = text.match(
    /^<attachment\b[^>]*>\n?([\s\S]*?)\n?<\/attachment>$/,
  );
  return match ? match[1] : text;
}

function truncateStoredAttachment(text: string): string {
  const unwrapped = unwrapTextAttachmentEnvelope(text);
  if (unwrapped.length <= MAX_STORED_ATTACHMENT_CHARS) return unwrapped;
  const omitted = unwrapped.length - MAX_STORED_ATTACHMENT_CHARS;
  return `${unwrapped.slice(0, MAX_STORED_ATTACHMENT_CHARS)}\n\n[Attachment truncated after ${MAX_STORED_ATTACHMENT_CHARS.toLocaleString()} characters; ${omitted.toLocaleString()} characters omitted from persisted chat history.]`;
}

function textAttachmentEnvelope(
  att: AgentChatAttachment,
  text: string,
): string {
  const attrs = [
    `name="${escapeAttachmentAttribute(att.name || "attachment")}"`,
    att.contentType
      ? `contentType="${escapeAttachmentAttribute(att.contentType)}"`
      : null,
    att.type ? `type="${escapeAttachmentAttribute(att.type)}"` : null,
  ].filter(Boolean);
  return `<attachment ${attrs.join(" ")}>\n${truncateStoredAttachment(text)}\n</attachment>`;
}

function buildStoredAttachments(
  attachments: AgentChatAttachment[] | undefined,
  runId: string | undefined,
): any[] {
  return (attachments ?? [])
    .map((att, index) => {
      const id = `server-${runId ?? Date.now()}-attachment-${index}`;
      if (att.displayOnly === true) {
        return {
          id,
          type: att.type === "image" ? "image" : "file",
          name: att.name,
          contentType: att.contentType,
          status: { type: "complete" },
          content:
            typeof att.text === "string" && att.text.length > 0
              ? [{ type: "text", text: textAttachmentEnvelope(att, att.text) }]
              : [],
          metadata: { displayOnly: true },
        };
      }
      const uploadedUrl = (att as any).url as string | undefined;
      const inlineDataUrl = isDataUrlReference(uploadedUrl);
      const inlinePayload = isInlineAttachmentPayload(att.data);
      if (uploadedUrl && !inlineDataUrl) {
        const referenceOnly = (att as any).referenceOnly === true;
        const storedAsImage = att.type === "image" && !referenceOnly;
        return {
          id,
          type: storedAsImage ? "image" : "file",
          name: att.name,
          contentType: att.contentType,
          status: { type: "complete" },
          content: storedAsImage
            ? [{ type: "image", image: uploadedUrl }]
            : [
                {
                  type: "file",
                  url: uploadedUrl,
                  mimeType: att.contentType,
                  filename: att.name,
                },
              ],
          metadata: {
            uploadUrl: uploadedUrl,
            uploadProvider: (att as any).uploadProvider as string | undefined,
            ...(referenceOnly
              ? {
                  referenceOnly: true,
                  securityNote: (att as any).securityNote as string | undefined,
                }
              : {}),
          },
        };
      }

      const text =
        typeof att.text === "string"
          ? att.text
          : typeof att.data === "string" && !inlinePayload
            ? att.data
            : undefined;
      if (typeof text === "string" && text.length > 0) {
        return {
          id,
          type: "file",
          name: att.name,
          contentType: att.contentType,
          status: { type: "complete" },
          content: [{ type: "text", text: textAttachmentEnvelope(att, text) }],
        };
      }

      if (inlineDataUrl || inlinePayload || att.storageRequired === true) {
        const uploadFailed = att.storageUploadFailed === true;
        return {
          id,
          type: att.type === "image" ? "image" : "file",
          name: att.name,
          contentType: att.contentType,
          status: { type: "complete" },
          content: [
            {
              type: "text",
              text:
                att.storageReconnectRequired === true
                  ? "Attachment not retained: the Builder.io connection for file storage needs to be reconnected. Reconnect Builder in Settings → Integrations → Builder, then attach the file again."
                  : inlineDataUrl
                    ? "Attachment not retained: inline data URLs cannot be stored in thread history. Attach the file using durable storage to keep it available throughout this thread."
                    : uploadFailed
                      ? "Attachment not retained: the configured object-storage upload failed. Retry the upload to keep files available throughout this thread."
                      : "Attachment not retained: connect object storage to keep files available throughout this thread.",
            },
          ],
          metadata: {
            storageRequired: true,
            ...(uploadFailed ? { storageUploadFailed: true } : {}),
            ...(att.storageReconnectRequired === true
              ? { storageReconnectRequired: true }
              : {}),
          },
        };
      }
      return null;
    })
    .filter(Boolean);
}

export function buildUserMessage(opts: {
  text: string;
  attachments?: AgentChatAttachment[];
  runId?: string;
  turnId?: string;
  agentKitMessageId?: string;
  queuedMessageId?: string;
  submissionExpiresAt?: unknown;
  createdAt?: Date;
  /** The turn was refused before a run started; its retry reads this back. */
  refusedRetry?: RefusedTurnRetryContext;
}): {
  id: string;
  createdAt: Date;
  role: "user";
  content: ContentPart[];
  attachments?: any[];
  metadata: Record<string, unknown>;
} {
  const attachments = buildStoredAttachments(opts.attachments, opts.runId);
  return {
    id: `server-user-${opts.runId ?? Date.now()}`,
    createdAt: opts.createdAt ?? new Date(),
    role: "user",
    content: [{ type: "text", text: opts.text }],
    ...(attachments.length > 0 ? { attachments } : {}),
    metadata: {
      ...opts.refusedRetry,
      custom: {
        submittedRunId: opts.runId,
        ...(opts.turnId ? { submittedTurnId: opts.turnId } : {}),
        ...(opts.agentKitMessageId
          ? { agentKitMessageId: opts.agentKitMessageId }
          : {}),
        ...(opts.queuedMessageId
          ? { agentNativeQueuedMessageId: opts.queuedMessageId }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(opts, "submissionExpiresAt")
          ? {
              [AGENT_NATIVE_SUBMISSION_EXPIRES_AT_METADATA_KEY]:
                opts.submissionExpiresAt,
            }
          : {}),
        ...(opts.refusedRetry ? { [RUN_NOT_STARTED_METADATA_KEY]: true } : {}),
      },
    },
  };
}

function toCoreCodeAgentTranscriptEvent(
  event: CodeAgentThreadTranscriptEvent,
): CoreCodeAgentTranscriptEvent {
  return {
    schemaVersion: 1,
    id: event.id,
    runId: event.runId,
    kind: (event.kind ??
      event.type ??
      "status") as CoreCodeAgentTranscriptEvent["kind"],
    message: event.message ?? event.text ?? "",
    createdAt: event.createdAt,
    metadata: {
      ...(event.metadata ?? {}),
      ...(event.artifactPath ? { artifactPath: event.artifactPath } : {}),
      ...(event.artifactUrl ? { artifactUrl: event.artifactUrl } : {}),
    },
    ...(event.signal ? { signal: event.signal } : {}),
  };
}

function contentPartForCodeAgentTranscriptItem(
  item: NormalizedCodeAgentTranscriptItem,
  options: BuildRepositoryFromCodeAgentTranscriptOptions,
): ContentPart | null {
  if (item.type === "assistant") {
    return item.text.trim() ? { type: "text", text: item.text } : null;
  }
  if (item.type === "tool") {
    return toolContentPartForCodeAgentTranscriptItem(item);
  }
  if (item.type === "thinking") {
    return thinkingContentPartForCodeAgentTranscriptItem(item);
  }
  if (item.type === "status") {
    const text = statusTextForCodeAgentTranscriptItem(item, options);
    return text ? { type: "text", text } : null;
  }
  return null;
}

function thinkingContentPartForCodeAgentTranscriptItem(
  item: NormalizedCodeAgentThinkingEvent,
): ContentPart | null {
  const text = item.text.trim();
  return text ? { type: "reasoning", text } : null;
}

function toolContentPartForCodeAgentTranscriptItem(
  item: NormalizedCodeAgentToolEvent,
): ContentPart {
  return {
    type: "tool-call",
    toolCallId: `code-tool-${item.id}`,
    toolName: item.tool ?? item.label ?? "code-agent",
    argsText: previewCodeAgentTranscriptValue(item.input) ?? "",
    args: recordArgsForCodeAgentTool(item.input),
    ...(item.result !== undefined
      ? { result: previewCodeAgentTranscriptValue(item.result) ?? "" }
      : {}),
    ...(item.structuredMeta ? { structuredMeta: item.structuredMeta } : {}),
    ...(item.pendingApprovalKey
      ? { approval: { approvalKey: item.pendingApprovalKey } }
      : {}),
  };
}

function statusTextForCodeAgentTranscriptItem(
  item: NormalizedCodeAgentStatusEvent,
  options: BuildRepositoryFromCodeAgentTranscriptOptions,
): string | null {
  if (options.hideCredentialMessages && isCredentialGapCodeAgentEvent(item)) {
    return null;
  }
  if (item.statusKind === "artifact") {
    const event = item.events[0];
    const path =
      stringRecordValue(event?.metadata, "artifactPath") ??
      stringRecordValue(event?.metadata, "path");
    const url = stringRecordValue(event?.metadata, "artifactUrl");
    const target = url ?? path;
    return target
      ? `Artifact: ${item.text}\n${target}`
      : `Artifact: ${item.text}`;
  }
  if (item.level === "info" && item.statusKind !== "note") return null;
  return item.text;
}

function codeAgentAttachmentsFromEvents(
  events: readonly CoreCodeAgentTranscriptEvent[],
): AgentChatAttachment[] {
  for (const event of events) {
    const raw = event.metadata?.attachments;
    if (!Array.isArray(raw) || raw.length === 0) continue;
    const attachments: AgentChatAttachment[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const name = stringRecordValue(record, "name");
      if (!name) continue;
      const contentType = stringRecordValue(record, "type");
      const text = stringRecordValue(record, "text");
      const dataUrl = stringRecordValue(record, "dataUrl");
      attachments.push({
        type: dataUrl ? "image" : "file",
        name,
        ...(contentType ? { contentType } : {}),
        ...(text ? { text } : {}),
        ...(dataUrl ? { data: dataUrl } : {}),
      });
    }
    if (attachments.length > 0) return attachments;
  }
  return [];
}

function recordArgsForCodeAgentTool(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    result[key] =
      typeof entry === "string"
        ? entry
        : (previewCodeAgentTranscriptValue(entry) ?? "");
  }
  return result;
}

function previewCodeAgentTranscriptValue(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const text =
    typeof value === "string" ? value : (JSON.stringify(value, null, 2) ?? "");
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  return trimmed.length > 4000 ? `${trimmed.slice(0, 4000)}\n...` : trimmed;
}

function stringRecordValue(
  record: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  const value = record?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function upsertUserMessage(repo: any, userMsg: UserMessage): any {
  const nextRepo = clearThreadSuggestions(normalizeThreadRepository(repo));

  const lastIndex = nextRepo.messages.length - 1;
  const lastEntry = lastIndex >= 0 ? nextRepo.messages[lastIndex] : undefined;
  const lastMsg = getStoredMessage(lastEntry);
  if (lastMsg?.role === "user" && messagesMatch(lastMsg, userMsg)) {
    nextRepo.messages[lastIndex] = {
      ...lastEntry,
      message: {
        ...lastMsg,
        metadata: {
          ...lastMsg.metadata,
          custom: {
            ...lastMsg.metadata?.custom,
            ...(userMsg.metadata.custom as Record<string, unknown>),
          },
        },
      },
    };
    return nextRepo;
  }

  const parentId =
    typeof nextRepo.headId === "string"
      ? nextRepo.headId
      : lastIndex >= 0
        ? (messageId(getStoredMessage(lastEntry)) ?? null)
        : null;
  nextRepo.messages.push({ message: userMsg, parentId });
  nextRepo.headId = userMsg.id;
  return nextRepo;
}

function shouldReplaceLastAssistant(
  lastMessage: any,
  assistantMsg: AssistantMessage,
): boolean {
  const lastContent = lastMessage?.content;
  if (messageContentIsEmpty(lastContent)) return true;

  const lastRunId = getMessageRunId(lastMessage);
  const nextRunId = getMessageRunId(assistantMsg);
  if (lastRunId && nextRunId && lastRunId === nextRunId) return true;
  if (lastRunId && nextRunId && lastRunId !== nextRunId) return false;

  const lastStatus = lastMessage?.status;
  if (lastStatus && !isTerminalAssistantStatus(lastStatus)) return true;

  try {
    if (JSON.stringify(lastContent) === JSON.stringify(assistantMsg.content)) {
      return true;
    }
  } catch {
    // Fall through to the text-prefix check.
  }

  const lastText = messageText(lastContent).trim();
  const nextText = messageText(assistantMsg.content).trim();
  if (isTerminalAssistantStatus(lastStatus)) return false;
  return Boolean(lastText && nextText && nextText.startsWith(lastText));
}

export function upsertAssistantMessage(
  repo: any,
  assistantMsg: AssistantMessage,
  parentId?: string | null,
): any {
  const nextRepo = normalizeThreadRepository(repo);

  const lastIndex = nextRepo.messages.length - 1;
  const lastEntry = lastIndex >= 0 ? nextRepo.messages[lastIndex] : undefined;
  const lastMsg = getStoredMessage(lastEntry);
  const lastRole = lastMsg?.role;
  const lastParentId = lastEntry ? getStoredParentId(lastEntry) : undefined;

  if (
    lastRole === "assistant" &&
    (parentId === undefined || lastParentId === parentId) &&
    shouldReplaceLastAssistant(lastMsg, assistantMsg)
  ) {
    nextRepo.messages[lastIndex] = { ...lastEntry, message: assistantMsg };
    nextRepo.headId = assistantMsg.id;
    return nextRepo;
  }

  const fallbackParentId =
    typeof nextRepo.headId === "string"
      ? nextRepo.headId
      : nextRepo.messages.length > 0
        ? (messageId(
            getStoredMessage(nextRepo.messages[nextRepo.messages.length - 1]),
          ) ?? null)
        : null;
  const resolvedParentId =
    parentId === null ||
    (typeof parentId === "string" &&
      nextRepo.messages.some(
        (entry: any) => messageId(getStoredMessage(entry)) === parentId,
      ))
      ? parentId
      : fallbackParentId;
  nextRepo.messages.push({ message: assistantMsg, parentId: resolvedParentId });
  nextRepo.headId = assistantMsg.id;
  return nextRepo;
}

function turnIdOf(message: any): string | undefined {
  const t = message?.metadata?.custom?.turnId;
  return typeof t === "string" && t ? t : undefined;
}

function foldedRunIdsOf(message: any): string[] {
  const ids = message?.metadata?.custom?.foldedRunIds;
  return Array.isArray(ids)
    ? ids.filter((x: unknown): x is string => typeof x === "string")
    : [];
}

function assistantRunDurationMs(
  custom: Record<string, unknown>,
): number | null {
  const durationMs = custom[ASSISTANT_RUN_DURATION_METADATA_KEY];
  return typeof durationMs === "number" &&
    Number.isFinite(durationMs) &&
    durationMs >= 0
    ? durationMs
    : null;
}

function assistantContentWeight(content: unknown): number {
  if (!Array.isArray(content)) return 0;
  let weight = 0;
  for (const part of content) {
    if (part?.type === "text" && typeof part.text === "string") {
      weight += part.text.length;
    } else {
      weight += 1;
    }
  }
  return weight;
}

function appendFoldedContent(
  existing: any[],
  incoming: any[],
  separateRunBoundary = false,
): any[] {
  const merged = existing.map((p) => ({ ...p }));
  for (const part of incoming) {
    if (part?.type === "tool-call" && part.result !== undefined) {
      let pausedCallIndex = -1;
      for (let index = merged.length - 1; index >= 0; index -= 1) {
        const candidate = merged[index];
        if (
          candidate?.type === "tool-call" &&
          candidate.approvalPause === true &&
          candidate.toolCallId === part.toolCallId &&
          candidate.toolName === part.toolName &&
          toolInputsMatch(candidate.args, part.args)
        ) {
          pausedCallIndex = index;
          break;
        }
      }
      if (pausedCallIndex !== -1) {
        merged[pausedCallIndex] = { ...part };
        continue;
      }
    }

    const last = merged[merged.length - 1];
    if (
      part?.type === "text" &&
      typeof part.text === "string" &&
      last?.type === "text" &&
      typeof last.text === "string"
    ) {
      const text = `${separateRunBoundary ? "\n\n" : ""}${part.text}`;
      if (
        last.omitFromModelHistory === part.omitFromModelHistory &&
        last.omitFromPersistedHistory === part.omitFromPersistedHistory
      ) {
        last.text += text;
      } else {
        merged.push({ ...part, text });
      }
    } else {
      merged.push({ ...part });
    }
    separateRunBoundary = false;
  }
  return normalizeAssistantToolCallIds({
    role: "assistant",
    content: merged,
  }).content;
}

export function foldAssistantTurn(
  repo: any,
  assistantMsg: AssistantMessage,
  options: {
    turnId?: string;
    runId?: string;
    parentId?: string | null;
    agentKitOwnsContinuation?: boolean;
  },
): any {
  if (options.agentKitOwnsContinuation) return repo;
  const turnId = options.turnId;
  const runId = options.runId;
  if (!turnId)
    return upsertAssistantMessage(repo, assistantMsg, options.parentId);

  const nextRepo = normalizeThreadRepository(repo);
  const lastIndex = nextRepo.messages.length - 1;
  const lastEntry = lastIndex >= 0 ? nextRepo.messages[lastIndex] : undefined;
  const lastMsg = getStoredMessage(lastEntry);

  const sameTurn =
    lastMsg?.role === "assistant" &&
    (options.parentId === undefined ||
      getStoredParentId(lastEntry) === options.parentId) &&
    (turnIdOf(lastMsg) === turnId ||
      (!!runId && getMessageRunId(lastMsg) === runId));

  if (!sameTurn) {
    return upsertAssistantMessage(repo, assistantMsg, options.parentId);
  }

  const existingContent = Array.isArray(lastMsg.content) ? lastMsg.content : [];
  const incomingContent = Array.isArray(assistantMsg.content)
    ? assistantMsg.content
    : [];
  const existingFolded = foldedRunIdsOf(lastMsg);
  const incomingFolded = foldedRunIdsOf(assistantMsg);
  const runAlreadyFolded =
    !!runId &&
    (existingFolded.includes(runId) || getMessageRunId(lastMsg) === runId);
  const supersededRunReplay =
    runAlreadyFolded && !!runId && getMessageRunId(lastMsg) !== runId;
  const incomingCoversExistingRuns =
    existingFolded.length > 0 &&
    !!runId &&
    incomingFolded.includes(runId) &&
    existingFolded.every((foldedRunId) => incomingFolded.includes(foldedRunId));

  let mergedContent = existingContent;
  if (!supersededRunReplay) {
    if (incomingCoversExistingRuns) {
      mergedContent = incomingContent;
    } else if (runAlreadyFolded) {
      if (
        assistantContentWeight(incomingContent) >
        assistantContentWeight(existingContent)
      ) {
        mergedContent = incomingContent;
      }
    } else {
      mergedContent = appendFoldedContent(
        existingContent,
        incomingContent,
        lastMsg.status?.type === "incomplete",
      );
    }
  }

  const mergedFolded = Array.from(
    new Set([
      ...existingFolded,
      ...(supersededRunReplay ? [] : incomingFolded),
      ...(runId ? [runId] : []),
    ]),
  );

  const existingCustom =
    lastMsg.metadata?.custom && typeof lastMsg.metadata.custom === "object"
      ? (lastMsg.metadata.custom as Record<string, unknown>)
      : {};
  const incomingCustom =
    assistantMsg.metadata?.custom &&
    typeof assistantMsg.metadata.custom === "object"
      ? (assistantMsg.metadata.custom as Record<string, unknown>)
      : {};

  const mergedCustom: Record<string, unknown> = {
    ...existingCustom,
    ...(supersededRunReplay ? {} : incomingCustom),
    turnId,
    foldedRunIds: mergedFolded,
  };
  const existingDurationMs = assistantRunDurationMs(existingCustom);
  const incomingDurationMs = assistantRunDurationMs(incomingCustom);
  const mergedDurationMs = runAlreadyFolded
    ? existingDurationMs == null
      ? incomingDurationMs
      : incomingDurationMs == null
        ? existingDurationMs
        : Math.max(existingDurationMs, incomingDurationMs)
    : existingDurationMs == null && incomingDurationMs == null
      ? null
      : (existingDurationMs ?? 0) + (incomingDurationMs ?? 0);
  if (mergedDurationMs != null) {
    mergedCustom[ASSISTANT_RUN_DURATION_METADATA_KEY] = mergedDurationMs;
  }
  if (!supersededRunReplay && incomingCustom.continued !== true) {
    delete mergedCustom.continued;
  }
  // A turn's failure is its newest run's: a run that continued past an
  // earlier stop clears the stop's error instead of inheriting it.
  if (!runAlreadyFolded && incomingCustom.runError === undefined) {
    delete mergedCustom.runError;
  }

  const mergedMessage = {
    ...lastMsg,
    content: normalizeAssistantToolCallIds({
      role: "assistant",
      content: mergedContent,
    }).content,
    status: supersededRunReplay
      ? lastMsg.status
      : (assistantMsg.status ?? lastMsg.status),
    metadata: {
      ...lastMsg.metadata,
      runId: supersededRunReplay
        ? lastMsg.metadata?.runId
        : (runId ?? lastMsg.metadata?.runId),
      custom: mergedCustom,
    },
  };

  nextRepo.messages[lastIndex] = { ...lastEntry, message: mergedMessage };
  nextRepo.headId = mergedMessage.id ?? nextRepo.headId;
  return nextRepo;
}

function repositoryIndexOf(
  repo: { messages: readonly unknown[] },
  id: string,
): number {
  return repo.messages.findIndex(
    (entry) => messageId(getStoredMessage(entry)) === id,
  );
}

/**
 * Places each message delivered into a run after the reply written before
 * it, then the reply written after it. A refold updates them in place.
 */
function foldSteeredSegments(
  repo: unknown,
  steered: readonly SteeredRunSegment[],
) {
  const next = normalizeThreadRepository(repo);
  for (const { user, assistant } of steered) {
    if (repositoryIndexOf(next, user.id) < 0) {
      next.messages.push({
        message: user,
        parentId:
          typeof next.headId === "string"
            ? next.headId
            : (messageId(getStoredMessage(next.messages.at(-1))) ?? null),
      });
      next.headId = user.id;
    }
    if (!assistant) continue;
    const existing = repositoryIndexOf(next, assistant.id);
    if (existing >= 0) {
      next.messages[existing] = {
        ...next.messages[existing],
        message: assistant,
      };
      continue;
    }
    next.messages.push({ message: assistant, parentId: user.id });
    next.headId = assistant.id;
  }
  return next;
}

/**
 * Folds a run's reply and the messages delivered into it. Records the run
 * took from the queue but never journaled are appended after its reply, and
 * a refold updates the delivered messages in place.
 */
export function foldAssistantTurnWithSteers(
  repo: unknown,
  assistantMsg: Parameters<typeof foldAssistantTurn>[1] | null,
  steered: readonly SteeredRunSegment[],
  options: Parameters<typeof foldAssistantTurn>[2] & { runId: string },
) {
  const records = steeredRecords(repo).filter(
    (record) => record.runId === options.runId,
  );
  const segments = [
    ...steered,
    ...records
      .filter(
        (record) => !steered.some(({ user }) => user.id === record.message.id),
      )
      .map((record) => ({
        user: buildSteeredUserMessage(record.message, options.runId),
        delivered: record.message,
        assistant: null,
      })),
  ];
  const base = normalizeThreadRepository(repo);
  const firstSegment = segments.at(0);
  const refold =
    firstSegment !== undefined &&
    repositoryIndexOf(base, firstSegment.user.id) >= 0;
  const folded =
    assistantMsg && !refold
      ? foldAssistantTurn(base, assistantMsg, options)
      : base;
  if (segments.length === 0) return folded;
  const withSteered = foldSteeredSegments(folded, segments);
  if (records.length > 0) {
    withSteered[STEERED_QUEUED_MESSAGES_KEY] = steeredRecords(
      withSteered,
    ).filter((record) => record.runId !== options.runId);
  }
  return withSteered;
}

export function foldAgentChatRunCompletion(
  repo: unknown,
  assistantMsg: Parameters<typeof foldAssistantTurn>[1] | null,
  run: ThreadSuggestionRun &
    Pick<
      ActiveRun,
      "runId" | "turnId" | "parentId" | "agentKitApprovalContinuation"
    >,
  steered: readonly SteeredRunSegment[] = [],
) {
  const folded = foldAssistantTurnWithSteers(repo, assistantMsg, steered, {
    runId: run.runId,
    turnId: run.turnId,
    ...(run.parentId === undefined ? {} : { parentId: run.parentId }),
    agentKitOwnsContinuation: run.agentKitApprovalContinuation === true,
  });
  return foldThreadRunSuggestions(normalizeThreadRepository(folded), run);
}

/**
 * A turn the server refused before any run started (no usable model
 * credential, AI setup missing) still answers in the thread: a typed
 * assistant error in the durable history and a failed AgentKit run, keyed by
 * the turn id the client already uses as the run id, so the transcript shows
 * the failure card with a retry instead of an unanswered prompt.
 */
export function foldUnstartedTurnFailure(
  repo: any,
  failure: {
    runId: string;
    threadId: string;
    turnId?: string;
    code: string;
    message: string;
    at?: Date;
  },
): any {
  const assistant = buildAssistantMessage(
    [
      {
        seq: 0,
        event: {
          type: "error",
          error: failure.message,
          errorCode: failure.code,
        },
      },
    ],
    failure.runId,
    failure.turnId ? { turnId: failure.turnId } : {},
  );
  if (assistant) {
    assistant.metadata.custom = {
      ...(assistant.metadata.custom as Record<string, unknown> | undefined),
      [RUN_NOT_STARTED_METADATA_KEY]: true,
    };
  }
  const folded = assistant
    ? foldAssistantTurn(repo, assistant, {
        runId: failure.runId,
        turnId: failure.turnId,
      })
    : normalizeThreadRepository(repo);
  const at = (failure.at ?? new Date()).toISOString();
  const previous = folded.agentKit ?? {};
  const runs: AgentRunSnapshot[] = Array.isArray(previous.runs)
    ? previous.runs.filter(
        (run: AgentRunSnapshot | null) => run?.id !== failure.runId,
      )
    : [];
  return {
    ...folded,
    agentKit: {
      ...previous,
      runs: [
        ...runs,
        {
          id: failure.runId,
          threadId: failure.threadId,
          status: "failed",
          lastSequence: 0,
          startedAt: at,
          completedAt: at,
          error: {
            code: failure.code,
            message: failure.message,
            retryable: false,
          },
        } satisfies AgentRunSnapshot,
      ],
      activeRunIds: Array.isArray(previous.activeRunIds)
        ? previous.activeRunIds.filter((id: string) => id !== failure.runId)
        : [],
    },
  };
}

export function normalizeThreadTitle(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, 160);
}

export function extractThreadMeta(repo: any): {
  title: string;
  preview: string;
} {
  const titleOverride = normalizeThreadTitle(repo?._titleOverride);
  const msgs =
    Array.isArray(repo?.messages) && repo.messages.length
      ? repo.messages
      : repo?.agentKit?.messages;
  if (!Array.isArray(msgs)) return { title: titleOverride, preview: "" };

  let title = "";
  let preview = "";
  for (const entry of msgs) {
    const msg = entry?.message ?? entry;
    if (msg?.role !== "user" || msg.status === "streaming") continue;
    const content = msg.content ?? msg.parts;
    const textParts = Array.isArray(content)
      ? content
          .filter((p) => p?.type === "text" && typeof p.text === "string")
          .map((p) => p.text)
          .join(" ")
      : typeof content === "string"
        ? content
        : "";
    const visiblePrompt = stripAgentChatContextFromMessage(textParts)
      .replace(/@\[([^\]|]+)\|[^\]]*\]/g, "@$1")
      .replace(/\s+/g, " ")
      .trim();
    if (visiblePrompt) {
      if (!title) title = visiblePrompt.slice(0, 80);
      preview = visiblePrompt.slice(0, 120);
    }
  }
  return { title: titleOverride || title, preview };
}
