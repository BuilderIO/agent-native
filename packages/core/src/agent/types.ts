import type {
  AgentSubmissionReference,
  AgentSubmissionPayload,
  AgentRunOptions,
  AgentSuggestion,
} from "@agent-native/agentkit/protocol";

import type { A2AAgentActivitySnapshot } from "../a2a/activity.js";
import type { ActionChatUIConfig } from "../action-ui.js";
import type { WriteReceipt } from "../action.js";
import type { ArtifactReceipt } from "../artifacts/detect.js";
import type { AgentMcpAppPayload } from "../mcp-client/app-result.js";
import type {
  CredentialGrantType,
  CredentialMethod,
  CredentialSecretScope,
} from "../secrets/errors.js";
import type { ReasoningEffort } from "../shared/reasoning-effort.js";

export const ASSISTANT_RUN_DURATION_METADATA_KEY = "agentNativeRunDurationMs";

export interface AgentNativeJsonSchema {
  type?: string | string[];
  description?: string;
  enum?: unknown[];
  const?: unknown;
  default?: unknown;
  properties?: Record<string, AgentNativeJsonSchema>;
  required?: string[];
  additionalProperties?: boolean | AgentNativeJsonSchema;
  items?: AgentNativeJsonSchema;
  oneOf?: AgentNativeJsonSchema[];
  anyOf?: AgentNativeJsonSchema[];
  allOf?: AgentNativeJsonSchema[];
  not?: AgentNativeJsonSchema;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
}

export interface ActionTool {
  title?: string;
  description: string;
  parameters?: AgentNativeJsonSchema & {
    type: "object";
    properties: Record<string, AgentNativeJsonSchema>;
    required?: string[];
  };
}

/** @deprecated Use `ActionTool` instead */
export type ScriptTool = ActionTool;

export interface AgentMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AgentFileMutationProof {
  path: string;
  contentSha256: string;
}

export type AgentActionScopeJsonValue =
  | null
  | boolean
  | number
  | string
  | AgentActionScopeJsonValue[]
  | { [key: string]: AgentActionScopeJsonValue };

export type AgentActionScope = Record<string, AgentActionScopeJsonValue>;

export const AGENT_ACTION_SCOPE_MAX_BYTES = 8 * 1024;
const AGENT_ACTION_SCOPE_MAX_DEPTH = 8;
const AGENT_ACTION_SCOPE_MAX_NODES = 256;

function cloneAgentActionScopeValue(
  value: unknown,
  depth: number,
  state: { nodes: number },
): AgentActionScopeJsonValue {
  state.nodes += 1;
  if (
    depth > AGENT_ACTION_SCOPE_MAX_DEPTH ||
    state.nodes > AGENT_ACTION_SCOPE_MAX_NODES
  ) {
    throw new TypeError("actionScope exceeds its structural limits");
  }
  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "string"
  ) {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("actionScope must contain only JSON values");
    }
    return value;
  }
  if (Array.isArray(value)) {
    const keys = Reflect.ownKeys(value);
    if (
      keys.some(
        (key) =>
          typeof key !== "string" ||
          (key !== "length" &&
            (String(Number(key)) !== key || Number(key) >= value.length)),
      ) ||
      Object.keys(value).length !== value.length
    ) {
      throw new TypeError("actionScope must contain only JSON arrays");
    }
    return Array.from(value, (item) =>
      cloneAgentActionScopeValue(item, depth + 1, state),
    );
  }
  if (typeof value !== "object") {
    throw new TypeError("actionScope must contain only JSON values");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("actionScope must contain only JSON objects");
  }
  const object = value as Record<string, unknown>;
  const keys = Reflect.ownKeys(object);
  if (
    keys.some((key) => {
      if (typeof key !== "string") return true;
      const descriptor = Object.getOwnPropertyDescriptor(object, key);
      return !descriptor?.enumerable || !("value" in descriptor);
    })
  ) {
    throw new TypeError("actionScope must contain only JSON values");
  }
  return Object.fromEntries(
    Object.entries(object).map(([key, item]) => [
      key,
      cloneAgentActionScopeValue(item, depth + 1, state),
    ]),
  );
}

export function normalizeAgentActionScope(value: unknown): AgentActionScope {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError("actionScope must be a JSON object");
  }
  const cloned = cloneAgentActionScopeValue(value, 0, {
    nodes: 0,
  }) as AgentActionScope;
  if (
    new TextEncoder().encode(JSON.stringify(cloned)).byteLength >
    AGENT_ACTION_SCOPE_MAX_BYTES
  ) {
    throw new TypeError(
      `actionScope must be at most ${AGENT_ACTION_SCOPE_MAX_BYTES} bytes`,
    );
  }
  return cloned;
}

export function tryNormalizeAgentActionScope(
  value: unknown,
): AgentActionScope | undefined {
  try {
    return normalizeAgentActionScope(value);
  } catch (error) {
    if (error instanceof TypeError) return undefined;
    throw error;
  }
}

export type AgentChatStructuredContentPart =
  | { type: "text"; text: string }
  | {
      type: "image-reference";
      url: string;
      mediaType?: string;
      name?: string;
    }
  | {
      type: "tool-call";
      id?: string;
      toolCallId?: string;
      name?: string;
      toolName?: string;
      input?: unknown;
      args?: unknown;
      approvalKey?: string;
      approvalAskId?: string;
    }
  | {
      type: "tool-result";
      toolCallId: string;
      toolName?: string;
      toolInput?: string;
      content: string;
      isError?: boolean;
      approvalPause?: boolean;
      approvalAskId?: string;
    };

export interface AgentChatStructuredMessage {
  role: "user" | "assistant";
  content: AgentChatStructuredContentPart[];
}

export type AgentChatReference = AgentSubmissionReference;

export type MentionItemMedia =
  | {
      type: "text";
      text: string;
      backgroundColor?: string;
    }
  | {
      type: "image";
      src: string;
      fit?: "contain" | "cover";
      backgroundColor?: string;
    }
  | { type: "none" };

export interface MentionProviderItem {
  id: string;
  label: string;
  description?: string;
  icon?: string;
  media?: MentionItemMedia;
  refType: string;
  refId?: string;
  refPath?: string;
  slotKey?: string;
  slotLabel?: string;
  metadata?: Record<string, unknown>;
  clearsSlots?: string[];
  relatedReferences?: MentionProviderReference[];
}

export interface MentionProviderReference {
  label: string;
  icon?: string;
  media?: MentionItemMedia;
  source?: string;
  refType: string;
  refId?: string | null;
  refPath?: string | null;
  slotKey?: string;
  slotLabel?: string;
  metadata?: Record<string, unknown>;
  clearsSlots?: string[];
  relatedReferences?: MentionProviderReference[];
}

export interface MentionProvider {
  label: string;
  icon?: string;
  search: (
    query: string,
    event?: any,
  ) => MentionProviderItem[] | Promise<MentionProviderItem[]>;
}

export interface AgentChatAttachment {
  type: string;
  name: string;
  id?: string;
  mediaType?: string;
  displayOnly?: boolean;
  data?: string;
  url?: string;
  uploadProvider?: string;
  referenceOnly?: boolean;
  securityNote?: string;
  storageRequired?: boolean;
  storageUploadFailed?: boolean;
  storageReconnectRequired?: boolean;
  contentType?: string;
  referenceUrl?: string;
  text?: string;
}

export interface AgentChatScope {
  type: string;
  id: string;
  label?: string;
}

export interface AgentChatHarnessRequest {
  runtime: "claude-code" | "codex" | "pi" | "opencode";
}

export interface AgentChatRequest {
  message: string;
  /** AgentKit's submitted user message ID, used only to reconcile projections. */
  agentKitMessageId?: string;
  /** Original queue-shaped submit used for idempotent direct/queued admission. */
  submissionPayload?: AgentSubmissionPayload;
  options?: AgentRunOptions;
  actionScope?: AgentActionScope;
  queuedMessageId?: string;
  queuedMessageClaimId?: string;
  displayMessage?: string;
  history?: AgentMessage[];
  structuredHistory?: AgentChatStructuredMessage[];
  loadedSkillSlugs?: string[];
  references?: AgentChatReference[];
  threadId?: string;
  parentId?: string | null;
  attachments?: AgentChatAttachment[];
  internalContinuation?: boolean;
  /** The time-limit stop this request continues, in the same turn. */
  autoContinueOfRunId?: string;
  /** The stopped run a person chose to continue, in the same turn. */
  continueOfRunId?: string;
  __backgroundRun?: {
    runId: string;
    turnId?: string;
    continuationReason?:
      | "run_timeout"
      | "loop_limit"
      | "max_tokens"
      | "no_progress"
      | "stream_ended"
      | "gateway_timeout"
      | "network_interrupted"
      | "rate_limited";
    actionPreparationTool?: string;
    continuationCount?: number;
    noProgressErrorCode?: string;
    noProgressCount?: number;
    backgroundFunctionRuntimeExpected?: boolean;
    payloadRef?: boolean;
  };
  /**
   * Server-resolved action authorization carried across authenticated durable
   * background dispatches. Normal client requests must not trust this field;
   * the foreground handler deletes and replaces it before persistence.
   */
  __resolvedActionSurface?:
    | {
        orgId: string | null;
        allowedActionNames: string[];
        actionScope?: AgentActionScope;
      }
    | {
        orgId: string | null;
        mode: "default";
      };
  /**
   * Names of the request-scoped additional actions the turn started with,
   * carried across authenticated durable background dispatches so a
   * continuation keeps the same tool set. Deleted from client requests.
   */
  __resolvedAdditionalActionNames?: string[];
  turnId?: string;
  /** Turn metadata the client forwards; read only for the keys it names. */
  metadata?: Record<string, unknown>;
  mode?: "act" | "plan";
  model?: string;
  engine?: string;
  effort?: ReasoningEffort;
  usageLabel?: string;
  browserTabId?: string;
  scope?: AgentChatScope | null;
  harness?: AgentChatHarnessRequest;
  trackInRunsTray?: boolean;
  approvedToolCalls?: string[];
  approvedToolCallAskIds?: string[];
  skipPendingSelectionContext?: boolean;
}

export type AgentToolInput = Record<string, unknown>;

export interface AgentChatRichEventReference {
  kind: string;
  id: string;
  label?: string;
  uri?: string;
}

export interface AgentChatRichEventEnvelope {
  namespace: string;
  name: string;
  version?: number;
  data?: unknown;
  references?: AgentChatRichEventReference[];
  metadata?: Record<string, unknown>;
}

export interface AgentChatRunModelEvent extends AgentChatRichEventEnvelope {
  namespace: "agent-native";
  name: "run-model";
  data: { effectiveModel: string };
}

/**
 * Why a write's outcome is unknown. `rejection`: it failed and said so,
 * without showing it wrote nothing. `interruption`: its result never came.
 * `unattributed`: it returned, but what ran cannot be attributed to it.
 */
export const UNKNOWN_WRITE_CAUSES = [
  "rejection",
  "interruption",
  "unattributed",
] as const;
export type UnknownWriteCause = (typeof UNKNOWN_WRITE_CAUSES)[number];

/** Stored and replayed events are read back untyped. */
export function isUnknownWriteCause(
  value: unknown,
): value is UnknownWriteCause {
  return (UNKNOWN_WRITE_CAUSES as readonly unknown[]).includes(value);
}

/**
 * Why a failed tool call failed, where the loop could tell: its arguments
 * failed validation before it ran, or it failed having written nothing.
 */
export type ToolErrorClass = "input_invalid" | "rejected";

/** One action a peer app paused on until a person approves it there. */
export interface A2APeerApproval {
  id: string;
  tool: string;
  url: string;
}

/** The widget a paused peer call shows while it waits on the person's approval in that app. */
export const AGENT_CALL_APPROVAL_WIDGET_KIND =
  "agent-native/agent-call-approval";

type AgentChatEventPayload =
  | { type: "text"; text: string }
  | { type: "thinking"; text: string }
  | { type: "suggestions"; suggestions: AgentSuggestion[] }
  | { type: "rich_event"; event: AgentChatRichEventEnvelope }
  | {
      type: "activity";
      label: string;
      tool?: string;
      id?: string;
      progressBytes?: number;
    }
  /** The model is still assembling an action input; sent before tool_start. */
  | { type: "tool_input_start"; tool?: string; id?: string }
  /** Incremental action-input text, kept separate from the finalized input. */
  | { type: "tool_input_delta"; tool?: string; id?: string; text: string }
  | { type: "stream_keepalive" }
  | {
      type: "model_stream";
      status: "start" | "end";
      reason?:
        | "end_turn"
        | "tool_use"
        | "max_tokens"
        | "stop_sequence"
        | "refusal"
        | "error";
      errorCode?: string;
    }
  | {
      type: "tool_start";
      tool: string;
      id?: string;
      executionStepId?: string;
      input: AgentToolInput;
      inputFingerprint?: string;
      inputStoredFingerprint?: string;
    }
  | {
      type: "tool_done";
      tool: string;
      id?: string;
      executionStepId?: string;
      input?: AgentToolInput;
      inputFingerprint?: string;
      inputStoredFingerprint?: string;
      result: string;
      isError?: boolean;
      errorCode?: string;
      completedSideEffect?: boolean;
      navigationKeys?: string[];
      /** The call was skipped without executing or serving a result. */
      notExecuted?: true;
      /** Compact action write evidence retained even when `result` is truncated. */
      receipt?: WriteReceipt;
      /** The credentials the call ran with, retained even when `result` is truncated. */
      credentialSources?: ToolCredentialSource[];
      /** A successful invocation explicitly settled its work. */
      actionSettled?: true;
      /** The model completed the tool-call round before the action ran. */
      settledOnCleanToolStop?: true;
      /** The action emitted warnings the model must reconcile. */
      hasAgentWarnings?: true;
      /**
       * Exact identity of the arguments the call ran with, defaults applied. A
       * continued turn replays a committed call only for the same identity.
       */
      argumentsHash?: string;
      /** Keyed HMAC identity for deterministic replay of a committed private tool call. */
      privateReplayIdentity?: string;
      /** False marks current completed events; absence is reserved for older journals. */
      approvalPause?: boolean;
      outcomeUnknown?: true;
      /** With `outcomeUnknown`: why it is unknown, when that was recorded. */
      unknownCause?: UnknownWriteCause;
      /** Why a failed call failed, where the loop could tell. */
      errorClass?: ToolErrorClass;
      /** With `input_invalid`: the failing argument paths, bounded, never values. */
      invalidPaths?: string[];
      replayed?: true;
      fileMutation?: AgentFileMutationProof;
      artifacts?: ArtifactReceipt[];
      mcpApp?: AgentMcpAppPayload;
      chatUI?: ActionChatUIConfig;
      chatUIResult?: unknown;
    }
  | {
      type: "approval_required";
      tool: string;
      input: Record<string, string>;
      approvalKey: string;
      /**
       * Fingerprint of the arguments the call would run with, defaults
       * applied. A transport that echoes `approvalKey` back without a
       * server-side approval record binds it with `approvalKeyWithArguments`.
       */
      argumentsHash?: string;
      /** The question the approval card asks; omitted for the generic one. */
      label?: string;
      allowPersistentApproval?: false;
      toolCallId?: string;
      askId?: string;
    }
  | {
      type: "connection_required";
      requestId: string;
      provider: string;
      reason: "connect" | "grant" | "reauthorize" | "admin_required";
      appId?: string;
      detail?: string;
      source?: { id: string; kind?: string; label?: string };
    }
  | {
      type: "agent_call";
      agent: string;
      status: "start" | "done" | "pending" | "error";
      agentCallId?: string;
      taskId?: string;
      durationMs?: number;
      terminalCode?: string;
      /**
       * Set on a "pending" call whose peer paused for a person to approve one
       * action in the peer app. `url` is that app's approval page, on the
       * peer's own origin; continuing `taskId` afterwards picks up the result.
       */
      approval?: A2APeerApproval;
    }
  | {
      type: "agent_call_progress";
      agent: string;
      state: string;
      elapsedSeconds: number;
      detail?: string;
      agentCallId?: string;
    }
  | {
      type: "agent_call_text";
      agent: string;
      text: string;
      agentCallId?: string;
    }
  | {
      type: "agent_call_activity";
      agent: string;
      snapshot: A2AAgentActivitySnapshot;
      agentCallId?: string;
    }
  | {
      type: "agent_task";
      taskId: string;
      threadId: string;
      description: string;
      name?: string;
      status: "running" | "completed" | "errored";
    }
  | {
      type: "agent_task_update";
      taskId: string;
      preview: string;
      currentStep?: string;
    }
  | {
      type: "agent_task_complete";
      taskId: string;
      summary: string;
    }
  | {
      type: "done";
      reason?: "user" | "loop_breaker" | "action_settled";
      message?: string;
      /**
       * On a user's Stop: the last event of the run their browser had shown,
       * or -1 for none. The saved reply keeps no text or reasoning written
       * after it.
       */
      shownThroughSeq?: number;
      durationMs?: number;
    }
  | {
      type: "error";
      error: string;
      errorCode?: string;
      upgradeUrl?: string;
      details?: string;
      recoverable?: boolean;
      providerRetryable?: boolean;
      /** For `write_tool_outcome_unknown`: the call held back. */
      blockedTool?: string;
      /** What left the earlier call of `blockedTool` unknown. */
      blockedBy?: UnknownWriteCause;
    }
  /**
   * Legacy SSE terminal event. New streams emit
   * `{ type: "error", errorCode: "missing_credentials" }` instead.
   */
  | { type: "missing_api_key" }
  | { type: "loop_limit"; maxIterations?: number }
  | {
      type: "tripwire";
      reason: string;
      processor?: string;
    }
  | {
      type: "auto_continue";
      reason: ContinuationReason;
      maxIterations?: number;
    }
  | { type: "clear"; allText?: boolean }
  /**
   * A queued message the user sent into this run with Send now, delivered at
   * a tool boundary. The run's later output is written under
   * `continuationMessageId`, so the message sits between the two replies.
   */
  | {
      type: "user_message";
      message: AgentChatSteeredUserMessage;
      continuationMessageId: string;
    };

export interface AgentChatSteeredUserMessage {
  /** The queued message id, kept as the delivered message id. */
  id: string;
  text: string;
  createdAt: string;
  attachments?: AgentChatAttachment[];
}

/** Internal marker: the live event is complete, but durable history must omit
 * its content because a private action exposed data during this turn. */
export type AgentChatEvent = AgentChatEventPayload & {
  omitFromPersistedHistory?: true;
};

export const CONTINUATION_REASONS = [
  "run_timeout",
  "loop_limit",
  "max_tokens",
  "no_progress",
  "stream_ended",
  "gateway_timeout",
  "network_interrupted",
  "rate_limited",
] as const;

export type ContinuationReason = (typeof CONTINUATION_REASONS)[number];

/**
 * `tool_done.errorCode` for a call whose tool name does not exist. Nothing ran
 * and the model self-corrects from the error, so chat UIs hide the cell.
 */
export const UNKNOWN_TOOL_ERROR_CODE = "unknown_tool";

export const RESPONSE_GUARD_RICH_EVENT_NAMESPACE =
  "agent-native.response-guard";
export const RESPONSE_GUARD_DRAFT_KEPT_EVENT = "draft_kept_after_failure";

export function isContinuationTerminalReason(reason: unknown): boolean {
  return (
    reason === "auto_continue" ||
    CONTINUATION_REASONS.includes(reason as ContinuationReason)
  );
}

export interface RunEvent {
  seq: number;
  event: AgentChatEvent;
}

export type RunStatus =
  | "running"
  | "completed"
  | "truncated"
  | "errored"
  | "aborted";

/** One credential a tool call ran with, as chat shows it ("Ran with: ..."). */
export interface ToolCredentialSource {
  provider: string;
  providerLabel?: string;
  method?: CredentialMethod;
  grantType?: CredentialGrantType;
  secretScope?: CredentialSecretScope;
  accountLabel?: string;
  connectionLabel?: string;
}
