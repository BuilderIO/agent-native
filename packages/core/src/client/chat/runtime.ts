import { AgentKitRunSlotBusyError } from "@agent-native/agentkit/client";
import {
  parseAgentQueuedSubmissionReceipt,
  type AgentRunOptions,
  type AgentSubmissionReference,
  type AgentQueuedSubmissionReceipt,
  type AgentSuggestion,
} from "@agent-native/agentkit/protocol";

import type { ActionChatUIConfig } from "../../action-ui.js";
import {
  AUTO_CONTINUE_OF_RUN_METADATA_KEY,
  CONTINUE_OF_RUN_METADATA_KEY,
} from "../../agent/auto-continue.js";
import {
  AGENT_CALL_APPROVAL_WIDGET_KIND,
  ASSISTANT_RUN_DURATION_METADATA_KEY,
  normalizeAgentActionScope,
  UNKNOWN_TOOL_ERROR_CODE,
  type A2APeerApproval,
  type AgentActionScope,
  type AgentChatStructuredContentPart,
  type AgentChatStructuredMessage,
} from "../../agent/types.js";
import type { AgentMcpAppPayload } from "../../mcp-client/app-result.js";
import { RUN_NOT_STARTED_METADATA_KEY } from "../../shared/agent-chat-run-not-started.js";
import { shouldOmitChatEventFromHistory } from "../../shared/private-snapshot.js";
import type { ReasoningEffort } from "../../shared/reasoning-effort.js";
import {
  agentEngineStatusUrlForChatApi,
  requireAgentEngineConfiguredForDispatch,
} from "../agent-engine-readiness.js";
import { getOrCreateAnalyticsSessionId } from "../analytics-session.js";
import { agentChatStreamingUrl, agentNativePath } from "../api-path.js";
import { CHAT_REQUEST_TOO_LARGE_MESSAGE } from "../error-format.js";
import {
  appendMissingFinalResponseWarning,
  clearAssistantDraftContent,
  findApprovalToolCallIndex,
  hasFailedOrUnknownToolResult,
  type ContentPart,
  type SSEEvent,
} from "../sse-event-processor.js";
import { getUiLocale } from "../ui-locale.js";
import { runOutcomeForCode, type ServerRunState } from "./run-outcome.js";
import {
  acceptedPromptForMetadata,
  DEFAULT_TURN_SURFACE,
  type TurnInitiator,
  type TurnSubmittedReport,
} from "./turn-submitted.js";

export type { ServerRunState } from "./run-outcome.js";

export type AgentChatRuntimeId = string;
export type AgentChatRuntimeSessionId = string;
export type AgentChatRuntimeTurnId = string;
export type AgentChatRuntimeMessageId = string;
export type AgentChatRuntimeToolCallId = string;
export type AgentChatRuntimeMetadata = Record<string, unknown>;
export type AgentChatRuntimeAwaitable<T> = T | Promise<T>;

export const AGENT_NATIVE_RUN_RESUME_STATE_METADATA_KEY =
  "agentNativeRunResumeState";

const AGENTKIT_TOOL_HISTORY_OMISSION_MESSAGE_ID_PREFIX =
  "agentkit-tool-history-omission";

export type AgentChatRuntimeKind =
  | "agent-native"
  | "external-agent"
  | "code-agent"
  | (string & {});

export type AgentChatRuntimeRole = "system" | "user" | "assistant" | "tool";

export interface AgentChatRuntimeContentPartBase<
  TType extends string = string,
> {
  readonly type: TType;
  readonly id?: string;
  readonly omitFromPersistedHistory?: true;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeTextPart extends AgentChatRuntimeContentPartBase<"text"> {
  readonly text: string;
  /** Explicit presentation authored by the runtime or host adapter. */
  readonly format?: "plain" | "markdown";
}

export interface AgentChatRuntimeReasoningPart extends AgentChatRuntimeContentPartBase<"reasoning"> {
  readonly text: string;
  readonly signature?: string;
}

export interface AgentChatRuntimeImagePart extends AgentChatRuntimeContentPartBase<"image"> {
  readonly data?: string;
  readonly url?: string;
  readonly mediaType?: string;
  readonly alt?: string;
}

export interface AgentChatRuntimeFilePart extends AgentChatRuntimeContentPartBase<"file"> {
  readonly data?: string;
  readonly url?: string;
  readonly mediaType?: string;
  readonly filename?: string;
}

export interface AgentChatRuntimeToolCallPart extends AgentChatRuntimeContentPartBase<"tool-call"> {
  readonly toolCallId: AgentChatRuntimeToolCallId;
  readonly toolName: string;
  readonly input?: unknown;
  readonly inputText?: string;
  readonly approval?: {
    readonly approvalKey: string;
    readonly askId?: string;
    readonly offerSkillRead?: true;
    readonly allowPersistentApproval?: false;
  };
  /** Keeps the exact approved invocation available within the continuation budget. */
  readonly approvedReplay?: true;
}

export interface AgentChatRuntimeToolResultPart extends AgentChatRuntimeContentPartBase<"tool-result"> {
  readonly toolCallId: AgentChatRuntimeToolCallId;
  readonly toolName?: string;
  readonly result?: unknown;
  readonly resultText?: string;
  readonly isError?: boolean;
  readonly approvalPause?: boolean;
  readonly approvalAskId?: string;
  readonly mcpApp?: AgentMcpAppPayload;
  readonly chatUI?: ActionChatUIConfig;
}

export interface AgentChatRuntimeDataPart extends AgentChatRuntimeContentPartBase<"data"> {
  readonly data: unknown;
  readonly mediaType?: string;
  readonly title?: string;
}

export interface AgentChatRuntimeCustomContentPart extends AgentChatRuntimeContentPartBase {
  readonly [key: string]: unknown;
}

export type AgentChatRuntimeKnownContentPart =
  | AgentChatRuntimeTextPart
  | AgentChatRuntimeReasoningPart
  | AgentChatRuntimeImagePart
  | AgentChatRuntimeFilePart
  | AgentChatRuntimeToolCallPart
  | AgentChatRuntimeToolResultPart
  | AgentChatRuntimeDataPart;

export type AgentChatRuntimeContentPart<
  TCustomPart extends AgentChatRuntimeCustomContentPart = never,
> = AgentChatRuntimeKnownContentPart | TCustomPart;

export interface AgentChatRuntimeMessage<
  TContentPart extends AgentChatRuntimeContentPartBase =
    AgentChatRuntimeKnownContentPart,
> {
  readonly id: AgentChatRuntimeMessageId;
  readonly role: AgentChatRuntimeRole;
  readonly content: readonly TContentPart[];
  readonly createdAt?: string;
  readonly status?: "streaming" | "complete" | "error";
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeAttachment {
  readonly id?: string;
  readonly type?: string;
  readonly name: string;
  readonly mediaType?: string;
  readonly contentType?: string;
  readonly data?: string;
  readonly url?: string;
  readonly referenceUrl?: string;
  readonly text?: string;
  readonly omitted?: "inline-bytes" | "unsafe-url";
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeToolDefinition {
  readonly name: string;
  readonly description?: string;
  readonly inputSchema?: Record<string, unknown>;
  readonly readOnly?: boolean;
  readonly destructive?: boolean;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeToolCall {
  readonly id: AgentChatRuntimeToolCallId;
  readonly name: string;
  readonly input?: unknown;
  readonly inputText?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export type AgentChatRuntimeToolStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface AgentChatRuntimeUsage {
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly reasoningTokens?: number;
  readonly cacheReadTokens?: number;
  readonly cacheWriteTokens?: number;
  readonly costCents?: number;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeMessageCapabilities {
  readonly streaming: boolean;
  readonly history?: boolean;
  readonly structuredContent?: boolean;
  readonly multimodal?: boolean;
  readonly attachments?: boolean;
}

export interface AgentChatRuntimeToolCapabilities {
  readonly events: boolean;
  readonly hostTools?: boolean;
  readonly inputStreaming?: boolean;
  readonly resultStreaming?: boolean;
  readonly approvals?: boolean;
  readonly mcpApps?: boolean;
}

export interface AgentChatRuntimeSessionCapabilities {
  readonly create: boolean;
  readonly restore?: boolean;
  readonly list?: boolean;
  readonly fork?: boolean;
  readonly detach?: boolean;
  readonly persistent?: boolean;
}

export interface AgentChatRuntimeCancellationCapabilities {
  readonly abortSignal?: boolean;
  readonly explicitCancel?: boolean;
  readonly interrupt?: boolean;
}

export interface AgentChatRuntimeModelCapabilities {
  readonly selectable?: boolean;
  readonly reasoningEffort?: boolean;
  readonly temperature?: boolean;
  readonly providerOptions?: boolean;
}

export interface AgentChatRuntimeArtifactCapabilities {
  readonly files?: boolean;
  readonly links?: boolean;
  readonly patches?: boolean;
  readonly progress?: boolean;
}

export interface AgentChatRuntimeRichCapabilities {
  readonly annotations?: boolean;
  readonly citations?: boolean;
  readonly widgets?: boolean;
  readonly clientEffects?: boolean;
  readonly uploadProgress?: boolean;
  readonly participants?: boolean;
  readonly interactions?: boolean;
  readonly tasks?: boolean;
  readonly taskGroups?: boolean;
  readonly extensions?: boolean;
  readonly connectionRequests?: boolean;
}

export interface AgentChatRuntimeCapabilities {
  readonly messages: AgentChatRuntimeMessageCapabilities;
  /** The runtime can resume a durable run stream after its reader disconnects. */
  readonly resumableRuns?: boolean;
  readonly tools?: AgentChatRuntimeToolCapabilities;
  readonly sessions?: AgentChatRuntimeSessionCapabilities;
  readonly cancellation?: AgentChatRuntimeCancellationCapabilities;
  readonly models?: AgentChatRuntimeModelCapabilities;
  readonly artifacts?: AgentChatRuntimeArtifactCapabilities;
  readonly rich?: AgentChatRuntimeRichCapabilities;
  readonly custom?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeCreateSessionInput {
  readonly id?: AgentChatRuntimeSessionId;
  readonly threadId?: string;
  readonly title?: string;
  readonly messages?: readonly AgentChatRuntimeMessage[];
  readonly resumeState?: unknown;
  readonly metadata?: AgentChatRuntimeMetadata;
  readonly abortSignal?: AbortSignal;
}

export interface AgentChatRuntimeListSessionsInput {
  readonly threadId?: string;
  readonly limit?: number;
  readonly cursor?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
  readonly abortSignal?: AbortSignal;
}

export type AgentChatRuntimeSessionStatus =
  | "idle"
  | "running"
  | "waiting"
  | "cancelled"
  | "completed"
  | "error";

export interface AgentChatRuntimeSessionSummary {
  readonly id: AgentChatRuntimeSessionId;
  readonly runtimeId: AgentChatRuntimeId;
  readonly threadId?: string;
  readonly title?: string;
  readonly status?: AgentChatRuntimeSessionStatus;
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeSessionSnapshot extends AgentChatRuntimeSessionSummary {
  readonly messages?: readonly AgentChatRuntimeMessage[];
  readonly resumeState?: unknown;
}

export interface AgentChatRuntimeTurnInput {
  readonly prompt?: string;
  readonly messages?: readonly AgentChatRuntimeMessage[];
  readonly submissionPayload?: unknown;
  readonly options?: AgentRunOptions;
  readonly references?: readonly AgentSubmissionReference[];
  readonly queuePromotion?: {
    readonly messageId: string;
    readonly claimId: string;
    readonly turnId: string;
  };
  readonly attachments?: readonly AgentChatRuntimeAttachment[];
  readonly tools?: readonly AgentChatRuntimeToolDefinition[];
  readonly model?: string;
  readonly reasoningEffort?: ReasoningEffort;
  readonly temperature?: number;
  readonly providerOptions?: Record<string, unknown>;
  readonly metadata?: AgentChatRuntimeMetadata;
  readonly abortSignal?: AbortSignal;
}

export interface AgentChatRuntimeApprovalResponse {
  readonly id: string;
  readonly approved: boolean;
  readonly message?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeConnectionResponse {
  readonly id: string;
  readonly status: "connected" | "declined";
  readonly connectionId?: string;
  readonly message?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeContinueInput {
  readonly turnId?: AgentChatRuntimeTurnId;
  readonly prompt?: string;
  readonly approval?: AgentChatRuntimeApprovalResponse;
  readonly connection?: AgentChatRuntimeConnectionResponse;
  /** Durable references to the continued turn's attachments; never bytes. */
  readonly attachments?: readonly AgentChatRuntimeAttachment[];
  readonly metadata?: AgentChatRuntimeMetadata;
  readonly abortSignal?: AbortSignal;
}

export interface AgentChatRuntimeCancelInput {
  readonly sessionId?: AgentChatRuntimeSessionId;
  readonly turnId?: AgentChatRuntimeTurnId;
  readonly runId?: string;
  readonly reason?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
  readonly abortSignal?: AbortSignal;
}

export type AgentChatRuntimeCancelStatus =
  | "cancelled"
  | "not-found"
  | "already-finished"
  | "unsupported";

export interface AgentChatRuntimeCancelResult {
  readonly status: AgentChatRuntimeCancelStatus;
  readonly message?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeEventBase<TType extends string = string> {
  readonly type: TType;
  readonly id?: string;
  readonly sessionId?: AgentChatRuntimeSessionId;
  readonly turnId?: AgentChatRuntimeTurnId;
  readonly timestamp?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeMessageStartEvent extends AgentChatRuntimeEventBase<"message-start"> {
  readonly message: AgentChatRuntimeMessage;
}

export type AgentChatRuntimeMessageDelta =
  | {
      readonly type: "text";
      readonly text: string;
      readonly partId?: string;
      readonly format?: "plain" | "markdown";
    }
  | {
      readonly type: "reasoning";
      readonly text: string;
      readonly partId?: string;
      readonly signature?: string;
    }
  | {
      readonly type: "data";
      readonly data: unknown;
      readonly partId?: string;
      readonly mediaType?: string;
    };

export interface AgentChatRuntimeMessageDeltaEvent extends AgentChatRuntimeEventBase<"message-delta"> {
  readonly messageId: AgentChatRuntimeMessageId;
  readonly delta: AgentChatRuntimeMessageDelta;
}

export interface AgentChatRuntimeMessageDoneEvent extends AgentChatRuntimeEventBase<"message-done"> {
  readonly message: AgentChatRuntimeMessage;
}

/** Replaces a streaming message's content without finishing it. */
export interface AgentChatRuntimeMessageReplaceEvent extends AgentChatRuntimeEventBase<"message-replace"> {
  readonly message: AgentChatRuntimeMessage;
}

export interface AgentChatRuntimeToolStartEvent extends AgentChatRuntimeEventBase<"tool-start"> {
  readonly toolCall: AgentChatRuntimeToolCall;
}

export interface AgentChatRuntimeToolDeltaEvent extends AgentChatRuntimeEventBase<"tool-delta"> {
  readonly toolCallId: AgentChatRuntimeToolCallId;
  readonly toolName?: string;
  readonly inputTextDelta?: string;
  readonly resultTextDelta?: string;
}

export interface AgentChatRuntimeToolDoneEvent extends AgentChatRuntimeEventBase<"tool-done"> {
  readonly toolCallId: AgentChatRuntimeToolCallId;
  readonly toolName: string;
  readonly status: AgentChatRuntimeToolStatus;
  readonly result?: unknown;
  readonly resultText?: string;
  readonly error?: string;
  readonly completedSideEffect?: boolean;
  readonly approvalPause?: boolean;
  readonly approvalAskId?: string;
  readonly mcpApp?: AgentMcpAppPayload;
  readonly chatUI?: ActionChatUIConfig;
}

export interface AgentChatRuntimeApprovalRequestEvent extends AgentChatRuntimeEventBase<"approval-request"> {
  readonly approvalId: string;
  readonly toolCallId?: AgentChatRuntimeToolCallId;
  readonly toolName?: string;
  readonly message: string;
  /** The action wrote `message`, so it says what is being approved. */
  readonly actionQuestion?: true;
  readonly input?: unknown;
  readonly offerSkillRead?: true;
  readonly allowPersistentApproval?: false;
  /** The server's approval row, when the agent-native store created one. */
  readonly askId?: string;
}

export interface AgentChatRuntimeApprovalResolvedEvent extends AgentChatRuntimeEventBase<"approval-resolved"> {
  readonly approvalId: string;
  readonly approved: boolean;
  readonly message?: string;
}

export interface AgentChatRuntimeConnectionRequestEvent extends AgentChatRuntimeEventBase<"connection-request"> {
  readonly requestId: string;
  readonly provider: string;
  readonly reason: "connect" | "grant" | "reauthorize" | "admin_required";
  readonly appId?: string;
  readonly detail?: string;
  readonly source?: AgentChatRuntimeObjectReference;
}

export interface AgentChatRuntimeStatusEvent extends AgentChatRuntimeEventBase<"status"> {
  readonly level?: "info" | "warning" | "error";
  readonly message: string;
  readonly code?: string;
}

export interface AgentChatRuntimeSuggestionsEvent extends AgentChatRuntimeEventBase<"suggestions"> {
  readonly suggestions: AgentSuggestion[];
}

export interface AgentChatRuntimeObjectReference {
  readonly id: string;
  readonly kind: string;
  readonly label?: string;
  readonly uri?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeAnnotation {
  readonly id: string;
  readonly kind: string;
  readonly label: string;
  readonly url?: string;
  readonly messageId?: AgentChatRuntimeMessageId;
  readonly start?: number;
  readonly end?: number;
  readonly object?: AgentChatRuntimeObjectReference;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeAnnotationEvent extends AgentChatRuntimeEventBase<"annotation"> {
  readonly operation: "create" | "update" | "remove";
  readonly annotation: AgentChatRuntimeAnnotation;
}

export interface AgentChatRuntimeWidget {
  readonly id: string;
  readonly kind: string;
  readonly title?: string;
  readonly data?: unknown;
  readonly state?: "loading" | "ready" | "error";
  readonly object?: AgentChatRuntimeObjectReference;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeWidgetEvent extends AgentChatRuntimeEventBase<"widget"> {
  readonly operation: "create" | "update" | "remove";
  readonly widget: AgentChatRuntimeWidget;
}

export type AgentChatRuntimeParticipantStatus =
  | "idle"
  | "working"
  | "waiting"
  | "paused"
  | "completed"
  | "failed"
  | "closed";

export interface AgentChatRuntimeParticipant {
  readonly id: string;
  readonly name: string;
  readonly kind?: string;
  readonly status?: AgentChatRuntimeParticipantStatus;
  readonly parentParticipantId?: string;
  readonly activeTaskId?: string;
  readonly description?: string;
  readonly origin?: AgentChatRuntimeObjectReference;
  readonly startedAt?: string;
  readonly updatedAt?: string;
  readonly completedAt?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeParticipantEvent extends AgentChatRuntimeEventBase<"participant"> {
  readonly operation: "register" | "update" | "unregister";
  readonly participant: AgentChatRuntimeParticipant;
}

export type AgentChatRuntimeWorkScope = "thread" | "workspace" | "external";

export interface AgentChatRuntimeInteraction {
  readonly id: string;
  readonly kind: string;
  readonly participantId?: string;
  readonly targetParticipantId?: string;
  readonly label?: string;
  readonly detail?: string;
  readonly scope?: AgentChatRuntimeWorkScope;
  readonly object?: AgentChatRuntimeObjectReference;
  readonly source?: AgentChatRuntimeObjectReference;
  readonly occurredAt?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeInteractionEvent extends AgentChatRuntimeEventBase<"interaction"> {
  readonly interaction: AgentChatRuntimeInteraction;
}

export type AgentChatRuntimeWorkStatus =
  | "pending"
  | "running"
  | "awaiting-input"
  | "completed"
  | "failed"
  | "cancelled";

export interface AgentChatRuntimeActivity {
  readonly id: string;
  readonly kind: string;
  readonly label: string;
  readonly detail?: string;
  readonly status: Exclude<
    AgentChatRuntimeWorkStatus,
    "pending" | "awaiting-input"
  >;
  readonly participantId?: string;
  readonly scope?: AgentChatRuntimeWorkScope;
  readonly object?: AgentChatRuntimeObjectReference;
  readonly source?: AgentChatRuntimeObjectReference;
  readonly data?: unknown;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeActivityEvent extends AgentChatRuntimeEventBase<"activity"> {
  readonly operation: "start" | "update" | "complete";
  readonly activity: AgentChatRuntimeActivity;
}

export interface AgentChatRuntimeTask {
  readonly id: string;
  readonly title: string;
  readonly status: AgentChatRuntimeWorkStatus;
  readonly kind?: string;
  readonly parentTaskId?: string;
  readonly assignedParticipantId?: string;
  readonly runId?: string;
  readonly threadId?: string;
  readonly detail?: string;
  readonly progress?: number;
  readonly summary?: string;
  readonly object?: AgentChatRuntimeObjectReference;
  readonly source?: AgentChatRuntimeObjectReference;
  readonly startedAt?: string;
  readonly updatedAt?: string;
  readonly completedAt?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeTaskEvent extends AgentChatRuntimeEventBase<"task"> {
  readonly operation: "create" | "update" | "complete";
  readonly task: AgentChatRuntimeTask;
}

export interface AgentChatRuntimeTaskGroup {
  readonly id: string;
  readonly taskIds: readonly string[];
  readonly title?: string;
  readonly status?: AgentChatRuntimeWorkStatus;
  readonly metadata?: AgentChatRuntimeMetadata;
}

export interface AgentChatRuntimeTaskGroupEvent extends AgentChatRuntimeEventBase<"task-group"> {
  readonly operation: "create" | "update" | "complete";
  readonly taskGroup: AgentChatRuntimeTaskGroup;
}

export interface AgentChatRuntimeUploadProgressEvent extends AgentChatRuntimeEventBase<"upload-progress"> {
  readonly uploadId: string;
  readonly status:
    | "pending"
    | "uploading"
    | "completed"
    | "failed"
    | "cancelled";
  readonly bytesSent?: number;
  readonly bytesTotal?: number;
  readonly object?: AgentChatRuntimeObjectReference;
  readonly error?: string;
}

export interface AgentChatRuntimeClientEffectEvent extends AgentChatRuntimeEventBase<"client-effect"> {
  readonly effectId: string;
  readonly kind: "effect" | "deeplink" | (string & {});
  readonly name: string;
  readonly data?: unknown;
  readonly object?: AgentChatRuntimeObjectReference;
}

export interface AgentChatRuntimeExtensionReference {
  readonly kind: string;
  readonly id: string;
  readonly label?: string;
  readonly uri?: string;
}

export interface AgentChatRuntimeExtensionEvent extends AgentChatRuntimeEventBase<"extension"> {
  readonly namespace: string;
  readonly name: string;
  readonly version?: number;
  readonly data?: unknown;
  readonly references?: readonly AgentChatRuntimeExtensionReference[];
}

export interface AgentChatRuntimeArtifactEvent extends AgentChatRuntimeEventBase<"artifact"> {
  readonly artifact: {
    readonly id?: string;
    readonly kind: string;
    readonly title?: string;
    readonly url?: string;
    readonly path?: string;
    readonly data?: unknown;
    readonly metadata?: AgentChatRuntimeMetadata;
  };
}

export interface AgentChatRuntimeFileEvent extends AgentChatRuntimeEventBase<"file"> {
  readonly path: string;
  readonly operation?: "create" | "update" | "delete" | "rename" | "unknown";
  readonly summary?: string;
}

export interface AgentChatRuntimeUsageEvent extends AgentChatRuntimeEventBase<"usage"> {
  readonly usage: AgentChatRuntimeUsage;
}

export interface AgentChatRuntimeErrorEvent extends AgentChatRuntimeEventBase<"error"> {
  readonly error: string;
  readonly code?: string;
  readonly recoverable?: boolean;
  readonly retryable?: boolean;
  readonly details?: unknown;
  readonly cause?: unknown;
}

export type AgentChatRuntimeContinuationEvent =
  AgentChatRuntimeEventBase<"continuation">;

export type AgentChatRuntimeDoneReason =
  | "complete"
  | "cancelled"
  | "error"
  | "interrupted"
  | "length"
  | "tool-use"
  | (string & {});

export interface AgentChatRuntimeDoneEvent extends AgentChatRuntimeEventBase<"done"> {
  readonly reason?: AgentChatRuntimeDoneReason;
}

export interface AgentChatRuntimeCustomEvent extends AgentChatRuntimeEventBase {
  readonly [key: string]: unknown;
}

export type AgentChatRuntimeKnownEvent =
  | AgentChatRuntimeMessageStartEvent
  | AgentChatRuntimeMessageDeltaEvent
  | AgentChatRuntimeMessageDoneEvent
  | AgentChatRuntimeMessageReplaceEvent
  | AgentChatRuntimeToolStartEvent
  | AgentChatRuntimeToolDeltaEvent
  | AgentChatRuntimeToolDoneEvent
  | AgentChatRuntimeApprovalRequestEvent
  | AgentChatRuntimeApprovalResolvedEvent
  | AgentChatRuntimeConnectionRequestEvent
  | AgentChatRuntimeStatusEvent
  | AgentChatRuntimeSuggestionsEvent
  | AgentChatRuntimeAnnotationEvent
  | AgentChatRuntimeWidgetEvent
  | AgentChatRuntimeParticipantEvent
  | AgentChatRuntimeInteractionEvent
  | AgentChatRuntimeActivityEvent
  | AgentChatRuntimeTaskEvent
  | AgentChatRuntimeTaskGroupEvent
  | AgentChatRuntimeUploadProgressEvent
  | AgentChatRuntimeClientEffectEvent
  | AgentChatRuntimeExtensionEvent
  | AgentChatRuntimeArtifactEvent
  | AgentChatRuntimeFileEvent
  | AgentChatRuntimeUsageEvent
  | AgentChatRuntimeErrorEvent
  | AgentChatRuntimeContinuationEvent
  | AgentChatRuntimeDoneEvent;

export type AgentChatRuntimeEvent<
  TCustomEvent extends AgentChatRuntimeCustomEvent = never,
> = AgentChatRuntimeKnownEvent | TCustomEvent;

export interface AgentChatRuntimeTurn<
  TEvent extends AgentChatRuntimeEventBase = AgentChatRuntimeKnownEvent,
> {
  readonly id?: AgentChatRuntimeTurnId;
  /**
   * The turn the server stored the run under (its `X-Turn-Id`), else the one
   * the request carried; absent for a replay the server did not name the turn
   * of. A continuation sends the turn it continues, and an approval resume
   * runs under its pending approval's turn, so this is not always `id`.
   */
  readonly requestTurnId?: AgentChatRuntimeTurnId;
  readonly sessionId: AgentChatRuntimeSessionId;
  readonly runId?: string;
  readonly metadata?: AgentChatRuntimeMetadata;
  readonly queuedSubmission?: AgentQueuedSubmissionReceipt;
  readonly events: AsyncIterable<TEvent>;
  /** Close the local event stream without cancelling the underlying run. */
  closeEvents?(): Promise<void> | void;
  cancel?(
    input?: AgentChatRuntimeCancelInput,
  ): Promise<AgentChatRuntimeCancelResult>;
}

export interface AgentChatRuntimeSendMessageInput extends AgentChatRuntimeTurnInput {
  readonly sessionId?: AgentChatRuntimeSessionId;
}

export interface AgentChatRuntimeSubscribeInput {
  readonly sessionId?: AgentChatRuntimeSessionId;
  readonly turnId?: AgentChatRuntimeTurnId;
  readonly runId?: string;
  readonly after?: number;
  readonly metadata?: AgentChatRuntimeMetadata;
  readonly abortSignal?: AbortSignal;
}

export interface AgentChatRuntimeReadRunStateInput extends AgentChatRuntimeSubscribeInput {
  /** Include the durable request id when checking whether a restored request is pending. */
  readonly includePendingConnectionRequest?: boolean;
}

export interface AgentChatRuntimeResumeInput extends AgentChatRuntimeSubscribeInput {
  readonly prompt?: string;
}

export interface AgentChatRuntimeSession<
  TEvent extends AgentChatRuntimeEventBase = AgentChatRuntimeKnownEvent,
> {
  readonly id: AgentChatRuntimeSessionId;
  readonly runtimeId: AgentChatRuntimeId;
  readonly threadId?: string;
  readonly capabilities?: Partial<AgentChatRuntimeCapabilities>;
  sendMessage?(
    input: AgentChatRuntimeTurnInput,
  ): AgentChatRuntimeAwaitable<AgentChatRuntimeTurn<TEvent>>;
  startTurn(
    input: AgentChatRuntimeTurnInput,
  ): AgentChatRuntimeAwaitable<AgentChatRuntimeTurn<TEvent>>;
  continueTurn?(
    input?: AgentChatRuntimeContinueInput,
  ): AgentChatRuntimeAwaitable<AgentChatRuntimeTurn<TEvent>>;
  cancelTurn?(
    input?: AgentChatRuntimeCancelInput,
  ): Promise<AgentChatRuntimeCancelResult>;
  snapshot?(): AgentChatRuntimeAwaitable<AgentChatRuntimeSessionSnapshot>;
  dispose?(): AgentChatRuntimeAwaitable<void>;
}

export interface AgentChatRuntime<
  TEvent extends AgentChatRuntimeEventBase = AgentChatRuntimeKnownEvent,
> {
  readonly id: AgentChatRuntimeId;
  readonly kind: AgentChatRuntimeKind;
  readonly label: string;
  readonly description?: string;
  readonly capabilities: AgentChatRuntimeCapabilities;
  createSession(
    input?: AgentChatRuntimeCreateSessionInput,
  ): AgentChatRuntimeAwaitable<AgentChatRuntimeSession<TEvent>>;
  restoreSession?(
    snapshot: AgentChatRuntimeSessionSnapshot,
  ): AgentChatRuntimeAwaitable<AgentChatRuntimeSession<TEvent>>;
  getSession?(input: {
    readonly sessionId: AgentChatRuntimeSessionId;
    readonly abortSignal?: AbortSignal;
  }): AgentChatRuntimeAwaitable<AgentChatRuntimeSession<TEvent> | null>;
  listSessions?(
    input?: AgentChatRuntimeListSessionsInput,
  ): AgentChatRuntimeAwaitable<readonly AgentChatRuntimeSessionSummary[]>;
  sendMessage?(
    input: AgentChatRuntimeSendMessageInput,
  ): AgentChatRuntimeAwaitable<AgentChatRuntimeTurn<TEvent>>;
  subscribe?(
    input: AgentChatRuntimeSubscribeInput,
  ): AgentChatRuntimeAwaitable<AsyncIterable<TEvent>>;
  resume?(
    input: AgentChatRuntimeResumeInput,
  ): AgentChatRuntimeAwaitable<AgentChatRuntimeTurn<TEvent>>;
  /**
   * The server's record of the newest run carrying this run's turn. A runtime
   * that provides it owns run outcome: a closed `subscribe` stream is then only
   * a connection fact. Rejects when the record cannot be read.
   */
  readRunState?(
    input: AgentChatRuntimeReadRunStateInput,
  ): Promise<ServerRunState>;
  cancel?(
    input: AgentChatRuntimeCancelInput,
  ): Promise<AgentChatRuntimeCancelResult>;
}

type FetchLike = typeof fetch;
type HeadersFactory =
  | HeadersInit
  | ((input: {
      sessionId?: AgentChatRuntimeSessionId;
      turnId?: AgentChatRuntimeTurnId;
      runId?: string;
    }) => HeadersInit | Promise<HeadersInit>);

export interface CreateHttpAgentChatRuntimeOptions<
  TEvent extends AgentChatRuntimeEventBase = AgentChatRuntimeKnownEvent,
> {
  readonly id?: AgentChatRuntimeId;
  readonly kind?: AgentChatRuntimeKind;
  readonly label?: string;
  readonly description?: string;
  readonly endpoint:
    | string
    | ((input: {
        session: AgentChatRuntimeSessionSummary;
        turn: AgentChatRuntimeTurnInput;
      }) => string | URL);
  readonly method?: "POST" | "PUT";
  readonly headers?: HeadersFactory;
  readonly credentials?: RequestCredentials;
  readonly fetch?: FetchLike;
  readonly capabilities?: Partial<AgentChatRuntimeCapabilities>;
  readonly mapRequest?: (input: {
    session: AgentChatRuntimeSessionSummary;
    turn: AgentChatRuntimeTurnInput;
    turnId: AgentChatRuntimeTurnId;
    requestTurnId: AgentChatRuntimeTurnId;
  }) => unknown;
  /** The turn id a turn's request carries; the runtime's own id by default. */
  readonly requestTurnId?: (input: {
    turn: AgentChatRuntimeTurnInput;
    turnId: AgentChatRuntimeTurnId;
  }) => AgentChatRuntimeTurnId;
  /**
   * Told once the endpoint accepts a turn, before its events are read. It is
   * not awaited and anything it throws is ignored.
   */
  readonly onTurnAccepted?: (input: {
    session: AgentChatRuntimeSessionSummary;
    turn: AgentChatRuntimeTurnInput;
    turnId: AgentChatRuntimeTurnId;
    /** The turn the server stored the run under, as on the returned turn. */
    requestTurnId: AgentChatRuntimeTurnId;
    runId: string;
  }) => void;
  /** Called at the final client boundary before a new turn reaches the endpoint. */
  readonly beforeStartTurn?: (input: {
    session: AgentChatRuntimeSessionSummary;
    turn: AgentChatRuntimeTurnInput;
    turnId: AgentChatRuntimeTurnId;
  }) => AgentChatRuntimeAwaitable<void>;
  readonly mapEvent?: (
    event: unknown,
    context: {
      sessionId: AgentChatRuntimeSessionId;
      turnId?: AgentChatRuntimeTurnId;
      runId?: string;
    },
  ) => TEvent | readonly TEvent[] | null;
  /** Continues a paused turn using that turn's original request context. */
  readonly continueTurn?: (input: {
    session: AgentChatRuntimeSessionSummary;
    continuation: AgentChatRuntimeContinueInput;
    previousTurn?: AgentChatRuntimeTurnInput;
    startTurn: (
      turn: AgentChatRuntimeTurnInput,
    ) => Promise<AgentChatRuntimeTurn<TEvent>>;
  }) => AgentChatRuntimeAwaitable<AgentChatRuntimeTurn<TEvent>>;
  readonly cancelEndpoint?:
    | string
    | ((input: AgentChatRuntimeCancelInput) => string | URL | null);
  readonly resumeEndpoint?:
    | string
    | ((input: AgentChatRuntimeSubscribeInput) => string | URL | null);
  readonly listSessionsEndpoint?: string | URL;
  readonly getSessionEndpoint?:
    | string
    | ((input: { sessionId: AgentChatRuntimeSessionId }) => string | URL);
}

export interface CreateAgentNativeChatRuntimeOptions {
  readonly id?: AgentChatRuntimeId;
  readonly label?: string;
  readonly description?: string;
  readonly apiUrl?: string;
  readonly streamingUrl?: string;
  readonly headers?: HeadersFactory;
  readonly fetch?: FetchLike;
  readonly threadId?: string;
  readonly browserTabId?: string;
  /** How much earlier tool work follow-up messages carry. Unset keeps 64 tool entries and 256 KiB. */
  readonly historyLimits?: StructuredHistoryLimits;
  readonly surface?: "app" | "dev-frame" | "desktop";
  readonly mode?: "act" | "plan";
  readonly model?: string;
  readonly engine?: string;
  readonly effort?: ReasoningEffort;
  readonly scope?: unknown;
  /** Requested action scope; captured once and authorized by the server. */
  readonly actionScope?: AgentActionScope;
}

const DEFAULT_RUNTIME_CAPABILITIES: AgentChatRuntimeCapabilities = {
  messages: {
    streaming: true,
    history: true,
    structuredContent: true,
    attachments: true,
  },
  tools: {
    events: true,
    hostTools: true,
    resultStreaming: true,
    mcpApps: true,
  },
  sessions: {
    create: true,
    restore: true,
    persistent: true,
  },
  cancellation: {
    abortSignal: true,
    explicitCancel: true,
  },
  models: {
    selectable: true,
    reasoningEffort: true,
  },
  artifacts: {
    files: true,
    links: true,
    progress: true,
  },
};

function mergeCapabilities(
  overrides?: Partial<AgentChatRuntimeCapabilities>,
): AgentChatRuntimeCapabilities {
  return {
    ...DEFAULT_RUNTIME_CAPABILITIES,
    ...overrides,
    messages: {
      ...DEFAULT_RUNTIME_CAPABILITIES.messages,
      ...overrides?.messages,
    },
    tools: {
      ...DEFAULT_RUNTIME_CAPABILITIES.tools,
      ...overrides?.tools,
      events:
        overrides?.tools?.events ?? DEFAULT_RUNTIME_CAPABILITIES.tools!.events,
    },
    sessions: {
      ...DEFAULT_RUNTIME_CAPABILITIES.sessions,
      ...overrides?.sessions,
      create:
        overrides?.sessions?.create ??
        DEFAULT_RUNTIME_CAPABILITIES.sessions!.create,
    },
    cancellation: {
      ...DEFAULT_RUNTIME_CAPABILITIES.cancellation,
      ...overrides?.cancellation,
    },
    models: { ...DEFAULT_RUNTIME_CAPABILITIES.models, ...overrides?.models },
    artifacts: {
      ...DEFAULT_RUNTIME_CAPABILITIES.artifacts,
      ...overrides?.artifacts,
    },
    ...(overrides?.rich ? { rich: { ...overrides.rich } } : {}),
  };
}

function createRuntimeId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createAbortController(signal?: AbortSignal): {
  controller: AbortController;
  cleanup: () => void;
} {
  const controller = new AbortController();
  if (!signal) return { controller, cleanup: () => {} };
  if (signal.aborted) controller.abort();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  return {
    controller,
    cleanup: () => signal.removeEventListener("abort", abort),
  };
}

async function resolveHeaders(
  headers: HeadersFactory | undefined,
  input: {
    sessionId?: AgentChatRuntimeSessionId;
    turnId?: AgentChatRuntimeTurnId;
    runId?: string;
  },
): Promise<Headers> {
  const resolved =
    typeof headers === "function" ? await headers(input) : headers;
  return new Headers(resolved);
}

function normalizeEndpoint(value: string | URL): string {
  return typeof value === "string" ? value : value.toString();
}

function isRuntimeEvent(value: unknown): value is AgentChatRuntimeEventBase {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as { type?: unknown }).type === "string"
  );
}

function parseJsonEvent(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "[DONE]") return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

async function* readJsonEventStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let pendingSseData: string[] = [];

  const flushSseData = function* (): Generator<unknown> {
    if (pendingSseData.length === 0) return;
    const parsed = parseJsonEvent(pendingSseData.join("\n"));
    pendingSseData = [];
    if (parsed) yield parsed;
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line.startsWith("data:")) {
          pendingSseData.push(line.slice(5).trimStart());
          continue;
        }
        if (line.trim() === "") {
          yield* flushSseData();
          continue;
        }
        const parsed = parseJsonEvent(line);
        if (parsed) yield parsed;
      }
    }

    if (buffer.trim()) {
      const parsed = parseJsonEvent(buffer);
      if (parsed) yield parsed;
    }
    yield* flushSseData();
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Some browser runtimes consider a cancelled stream locked for a tick.
    }
  }
}

function textResponseEvents(
  text: string,
  sessionId: AgentChatRuntimeSessionId,
  turnId?: AgentChatRuntimeTurnId,
): AgentChatRuntimeKnownEvent[] {
  const message: AgentChatRuntimeMessage = {
    id: createRuntimeId("message"),
    role: "assistant",
    content: [],
  };
  return [
    { type: "message-start", sessionId, turnId, message },
    ...(text
      ? [
          {
            type: "message-delta" as const,
            sessionId,
            turnId,
            messageId: message.id,
            delta: { type: "text" as const, text },
          },
        ]
      : []),
    { type: "message-done", sessionId, turnId, message },
    { type: "done", sessionId, turnId, reason: "complete" },
  ];
}

async function* eventsFromJsonResponse(
  value: unknown,
  sessionId: AgentChatRuntimeSessionId,
  turnId?: AgentChatRuntimeTurnId,
): AsyncGenerator<AgentChatRuntimeEvent> {
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isRuntimeEvent(item)) yield item as AgentChatRuntimeEvent;
    }
    return;
  }
  if (!value || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (Array.isArray(record.events)) {
    for (const item of record.events) {
      if (isRuntimeEvent(item)) yield item as AgentChatRuntimeEvent;
    }
    return;
  }
  const text =
    typeof record.message === "string"
      ? record.message
      : typeof record.text === "string"
        ? record.text
        : "";
  if (text) {
    for (const event of textResponseEvents(text, sessionId, turnId)) {
      yield event;
    }
  }
}

function defaultMapHttpRuntimeEvent(
  event: unknown,
  _context?: {
    sessionId: AgentChatRuntimeSessionId;
    turnId?: AgentChatRuntimeTurnId;
    runId?: string;
  },
): AgentChatRuntimeEvent | readonly AgentChatRuntimeEvent[] | null {
  if (!isRuntimeEvent(event)) return null;
  return event as AgentChatRuntimeEvent;
}

function normalizeMappedEvents<TEvent extends AgentChatRuntimeEventBase>(
  mapped: TEvent | readonly TEvent[] | null,
): readonly TEvent[] {
  if (!mapped) return [];
  return Array.isArray(mapped)
    ? (mapped as readonly TEvent[])
    : [mapped as TEvent];
}

async function* streamResponseEvents<TEvent extends AgentChatRuntimeEventBase>(
  response: Response,
  input: {
    sessionId: AgentChatRuntimeSessionId;
    turnId?: AgentChatRuntimeTurnId;
    runId?: string;
    mapEvent: (
      event: unknown,
      context: {
        sessionId: AgentChatRuntimeSessionId;
        turnId?: AgentChatRuntimeTurnId;
        runId?: string;
      },
    ) => TEvent | readonly TEvent[] | null;
    signal?: AbortSignal;
    onEventSeq?: (seq: number | undefined) => void;
  },
): AsyncGenerator<TEvent> {
  const context = {
    sessionId: input.sessionId,
    ...(input.turnId !== undefined ? { turnId: input.turnId } : {}),
    ...(input.runId !== undefined ? { runId: input.runId } : {}),
  };
  const contentType = response.headers.get("content-type") ?? "";
  if (response.body && !contentType.includes("application/json")) {
    for await (const raw of readJsonEventStream(response.body)) {
      if (input.signal?.aborted) return;
      const seq = asRecord(raw)?.seq;
      const eventSeq =
        typeof seq === "number" && Number.isSafeInteger(seq) && seq >= 0
          ? seq
          : undefined;
      const events = normalizeMappedEvents(input.mapEvent(raw, context));
      if (events.length === 0) input.onEventSeq?.(eventSeq);
      for (const [index, event] of events.entries()) {
        if (input.signal?.aborted) return;
        if (index === events.length - 1) input.onEventSeq?.(eventSeq);
        yield event;
      }
    }
    return;
  }

  const json = await response.json().catch(() => null);
  for await (const event of eventsFromJsonResponse(
    json,
    input.sessionId,
    input.turnId,
  )) {
    input.onEventSeq?.(undefined);
    for (const mapped of normalizeMappedEvents(
      input.mapEvent(event, context),
    )) {
      yield mapped;
    }
  }
}

/**
 * The facts of a submission exist twice in one request: inside `submissionPayload`, and
 * as the body's own `threadId` / message id / text / `references` / `options`. The
 * server refuses a start when the two disagree, comparing them field by field and
 * answering 400 "submissionPayload does not match this message"
 * (packages/core/src/agent/production-agent.ts).
 *
 * That makes every layer that changes one side a guaranteed refusal rather than a
 * merge: a transport wrapper that injects context patches `references` on the request
 * and leaves the payload alone, and a queued message that is rebuilt before it is sent
 * drifts the same way. Rather than asking each of those layers to remember to patch two
 * copies, the payload the client sends is DERIVED from the body here — one copy, one
 * value, and a wrapper's change reaches it because it changed the body.
 *
 * Only the cross-checked fields are taken from the body; anything else the payload
 * carries (its metadata, its fingerprint) is left exactly as it was.
 */
export function submissionPayloadForRequest(
  payload: unknown,
  body: {
    threadId: string;
    agentKitMessageId?: string;
    text: string;
    references?: readonly unknown[];
    options?: unknown;
  },
): unknown {
  if (
    payload === null ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    return payload;
  }
  const derived: Record<string, unknown> = {
    ...(payload as Record<string, unknown>),
    threadId: body.threadId,
    text: body.text,
  };
  if (body.agentKitMessageId) derived.id = body.agentKitMessageId;
  // The server compares `references ?? []` and `options ?? {}`, so an absent key and an
  // empty one are the same fact: mirror the body exactly instead of inventing values.
  if (body.references && body.references.length > 0) {
    derived.references = body.references;
  } else delete derived.references;
  if (body.options === undefined) delete derived.options;
  else derived.options = body.options;
  return derived;
}

function defaultHttpRuntimeRequest(input: {
  session: AgentChatRuntimeSessionSummary;
  turn: AgentChatRuntimeTurnInput;
  turnId: AgentChatRuntimeTurnId;
}) {
  return {
    sessionId: input.session.id,
    threadId: input.session.threadId,
    turnId: input.turnId,
    prompt: input.turn.prompt,
    messages: input.turn.messages,
    attachments: input.turn.attachments,
    submissionPayload: input.turn.submissionPayload,
    options: input.turn.options,
    references: input.turn.references,
    tools: input.turn.tools,
    model: input.turn.model,
    reasoningEffort: input.turn.reasoningEffort,
    temperature: input.turn.temperature,
    providerOptions: input.turn.providerOptions,
    metadata: input.turn.metadata,
  };
}

function runtimeErrorMessage(text: string, status: number): string {
  if (status === 413) return CHAT_REQUEST_TOO_LARGE_MESSAGE;
  if (!text) return `HTTP ${status}`;
  try {
    const parsed = asRecord(JSON.parse(text));
    const nestedError = asRecord(parsed?.error);
    if (typeof parsed?.error === "string") return parsed.error;
    if (typeof parsed?.message === "string") return parsed.message;
    if (typeof parsed?.statusMessage === "string") return parsed.statusMessage;
    if (typeof nestedError?.message === "string") return nestedError.message;
  } catch {
    // Keep raw text.
  }
  return text.slice(0, 500);
}

async function readErrorText(response: Response): Promise<string> {
  let text: string;
  try {
    text = await response.text();
  } catch {
    // coercion-ok: callers preserve response.status, so unreadable detail stays an HTTP failure.
    text = "";
  }
  return runtimeErrorMessage(text, response.status);
}

async function readHttpRuntimeError(response: Response): Promise<Error> {
  if (response.status === 413) {
    return Object.assign(new Error(CHAT_REQUEST_TOO_LARGE_MESSAGE), {
      code: "http_413",
      status: response.status,
      retryable: false,
    });
  }

  let text: string;
  try {
    text = await response.text();
  } catch {
    // coercion-ok: callers preserve response.status, so unreadable detail stays an HTTP failure.
    text = "";
  }
  let payload: Record<string, unknown> | undefined;
  try {
    payload = JSON.parse(text) as Record<string, unknown>;
  } catch {
    payload = undefined;
  }
  const data = asRecord(payload?.data);
  const nestedError = asRecord(payload?.error);
  const code =
    data?.code ?? payload?.code ?? payload?.errorCode ?? nestedError?.code;
  const status = response.status;
  const fallbackCode =
    status === 401
      ? "unauthorized"
      : status === 403
        ? "forbidden"
        : status === 404
          ? "not_found"
          : status === 429
            ? "rate_limited"
            : `http_${status}`;
  const explicitRetryable =
    data?.retryable ?? payload?.retryable ?? nestedError?.retryable;
  const activeRunId =
    data && "activeRunId" in data
      ? data.activeRunId
      : payload && "activeRunId" in payload
        ? payload.activeRunId
        : nestedError?.activeRunId;
  const submittedRunId =
    data && "submittedRunId" in data
      ? data.submittedRunId
      : payload && "submittedRunId" in payload
        ? payload.submittedRunId
        : nestedError?.submittedRunId;
  const hasActiveRunId =
    (data !== null && "activeRunId" in data) ||
    (payload !== undefined && "activeRunId" in payload) ||
    (nestedError !== null && "activeRunId" in nestedError);
  const activeRunIdValue =
    typeof activeRunId === "string" && activeRunId.length > 0;
  const explicitCode = typeof code === "string" ? code : undefined;
  const runSlotBusy =
    status === 409 &&
    (explicitCode === "run_slot_busy" ||
      (explicitCode === "queued_message_already_submitted" &&
        typeof submittedRunId === "string" &&
        submittedRunId.length > 0) ||
      (explicitCode === undefined &&
        (activeRunIdValue ||
          (typeof submittedRunId === "string" && submittedRunId.length > 0))));
  const errorCode =
    explicitCode ?? (runSlotBusy ? "run_slot_busy" : fallbackCode);
  const error = runSlotBusy
    ? new AgentKitRunSlotBusyError(
        activeRunIdValue && typeof activeRunId === "string"
          ? activeRunId
          : undefined,
        typeof submittedRunId === "string" && submittedRunId.length > 0
          ? submittedRunId
          : undefined,
      )
    : new Error(runtimeErrorMessage(text, response.status));
  Object.assign(error, {
    code: runSlotBusy ? "run_slot_busy" : errorCode,
    ...(hasActiveRunId ? { activeRunId } : {}),
    ...(typeof submittedRunId === "string" && submittedRunId.length > 0
      ? { submittedRunId }
      : {}),
    ...(data?.details === undefined &&
    payload?.details === undefined &&
    nestedError?.details === undefined
      ? {}
      : {
          details: data?.details ?? payload?.details ?? nestedError?.details,
        }),
    retryable:
      runSlotBusy ||
      (typeof explicitRetryable === "boolean"
        ? explicitRetryable
        : status === 408 || status === 429 || status >= 500),
    status,
  });
  return error;
}

/**
 * A turn that failed to start keeps its ids: the server records a turn it
 * refused under the request's turn id, and the client reports the failure
 * with both.
 */
function withTurnId(
  error: unknown,
  turnId: string,
  requestTurnId: string,
): unknown {
  if (error !== null && typeof error === "object" && !("turnId" in error)) {
    Object.assign(error, { turnId, requestTurnId });
  }
  return error;
}

function isRetryableRuntimeFailure(error: unknown): boolean {
  const record = asRecord(error);
  return (record?.retryable ?? record?.recoverable) === true;
}

export function createHttpAgentChatRuntime<
  TEvent extends AgentChatRuntimeEventBase = AgentChatRuntimeKnownEvent,
>(
  options: CreateHttpAgentChatRuntimeOptions<TEvent>,
): AgentChatRuntime<TEvent> {
  const fetchImpl = options.fetch ?? fetch;
  const capabilities = mergeCapabilities({
    ...options.capabilities,
    resumableRuns: Boolean(options.resumeEndpoint),
  });
  const runtimeId = options.id ?? "external:http";
  const mapEvent =
    options.mapEvent ??
    (defaultMapHttpRuntimeEvent as (
      event: unknown,
      context: {
        sessionId: AgentChatRuntimeSessionId;
        turnId?: AgentChatRuntimeTurnId;
        runId?: string;
      },
    ) => TEvent | readonly TEvent[] | null);

  const createSessionObject = (
    input?: AgentChatRuntimeCreateSessionInput,
  ): AgentChatRuntimeSession<TEvent> => {
    const sessionId =
      input?.id ?? input?.threadId ?? createRuntimeId("session");
    const summary: AgentChatRuntimeSessionSummary = {
      id: sessionId,
      runtimeId,
      threadId: input?.threadId,
      title: input?.title,
      status: "idle",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      metadata: input?.metadata,
    };
    let latestTurn: AgentChatRuntimeTurnInput | undefined;
    const previousTurns = new Map<string, AgentChatRuntimeTurnInput>();
    const forgetTurnContext = (
      turnId: string,
      turn: AgentChatRuntimeTurnInput,
    ) => {
      if (previousTurns.get(turnId) === turn) previousTurns.delete(turnId);
      if (latestTurn === turn) latestTurn = undefined;
    };

    const startTurn = async (
      turn: AgentChatRuntimeTurnInput,
    ): Promise<AgentChatRuntimeTurn<TEvent>> => {
      const turnId = turn.queuePromotion?.turnId ?? createRuntimeId("turn");
      const requestTurnId = options.requestTurnId?.({ turn, turnId }) ?? turnId;
      const { controller, cleanup } = createAbortController(turn.abortSignal);
      latestTurn = turn;
      previousTurns.set(turnId, turn);
      let response: Response;
      try {
        await options.beforeStartTurn?.({ session: summary, turn, turnId });
        const endpoint =
          typeof options.endpoint === "function"
            ? options.endpoint({ session: summary, turn })
            : options.endpoint;
        const headers = await resolveHeaders(options.headers, {
          sessionId,
          turnId,
        });
        if (!headers.has("Content-Type"))
          headers.set("Content-Type", "application/json");
        response = await fetchImpl(normalizeEndpoint(endpoint), {
          method: options.method ?? "POST",
          headers,
          credentials: options.credentials,
          body: JSON.stringify(
            options.mapRequest
              ? options.mapRequest({
                  session: summary,
                  turn,
                  turnId,
                  requestTurnId,
                })
              : defaultHttpRuntimeRequest({
                  session: summary,
                  turn,
                  turnId: requestTurnId,
                }),
          ),
          signal: controller.signal,
        });
      } catch (error) {
        cleanup();
        if (!isRetryableRuntimeFailure(error)) {
          forgetTurnContext(turnId, turn);
        }
        throw withTurnId(error, turnId, requestTurnId);
      }
      if (!response.ok) {
        cleanup();
        const error = await readHttpRuntimeError(response);
        if (!isRetryableRuntimeFailure(error)) {
          forgetTurnContext(turnId, turn);
        }
        throw withTurnId(error, turnId, requestTurnId);
      }

      if (response.status === 202) {
        let queuedSubmission: AgentQueuedSubmissionReceipt;
        try {
          if (
            !response.headers
              .get("Content-Type")
              ?.toLowerCase()
              .includes("application/json")
          ) {
            throw new TypeError("Expected a JSON queued submission receipt.");
          }
          queuedSubmission = parseAgentQueuedSubmissionReceipt(
            await response.json(),
          );
          const submission = asRecord(turn.submissionPayload);
          const expectedThreadId = summary.threadId ?? sessionId;
          if (
            queuedSubmission.message.threadId !== expectedThreadId ||
            (typeof submission?.id === "string" &&
              queuedSubmission.message.id !== submission.id)
          ) {
            throw new TypeError(
              "The queued submission receipt does not match this session turn.",
            );
          }
        } catch (cause) {
          cleanup();
          throw withTurnId(
            Object.assign(
              new Error(
                cause instanceof Error
                  ? `Invalid queued submission response: ${cause.message}`
                  : "Invalid queued submission response.",
                { cause },
              ),
              {
                code: "invalid_queued_submission_response",
                status: response.status,
                retryable: true,
              },
            ),
            turnId,
            requestTurnId,
          );
        }
        cleanup();
        forgetTurnContext(turnId, turn);
        return {
          id: turnId,
          sessionId,
          queuedSubmission,
          events: (async function* () {})(),
        };
      }

      const runId = response.headers.get("X-Run-Id") ?? undefined;
      const replay = response.headers.get("X-Dispatch-Mode") === "replay";
      // The server can store the run under another turn than the one asked
      // for: an approval resume runs under its pending approval's turn. A
      // replay streams a run an earlier request started, so without the
      // server's turn its turn is unknown, not this request's.
      const storedTurnId = response.headers.get("X-Turn-Id") || undefined;
      const runTurnId = storedTurnId ?? (replay ? undefined : requestTurnId);
      try {
        // A replay streams a turn the server already finished, and a stream
        // with no run id is a refusal (no model connected), not new work.
        if (runId && !replay) {
          options.onTurnAccepted?.({
            session: summary,
            turn,
            turnId,
            requestTurnId: storedTurnId ?? requestTurnId,
            runId,
          });
        }
      } catch {
        // coercion-ok: an observer of a started turn must not stop it.
      }
      let shownThroughSeq: number | undefined = -1;
      const events = (async function* () {
        let retryableFailure = false;
        try {
          for await (const event of streamResponseEvents(response, {
            sessionId,
            turnId,
            runId,
            mapEvent,
            signal: controller.signal,
            onEventSeq: (seq) => {
              if (seq !== undefined) shownThroughSeq = seq;
              else if (shownThroughSeq === -1) shownThroughSeq = undefined;
            },
          })) {
            if (event.type === "error") {
              retryableFailure = isRetryableRuntimeFailure(event);
            } else if (event.type === "done") {
              const reason = asRecord(event)?.reason;
              if (
                reason !== "tool-use" &&
                reason !== "interrupted" &&
                !(reason === "error" && retryableFailure)
              ) {
                forgetTurnContext(turnId, turn);
              }
            }
            yield event;
          }
        } finally {
          cleanup();
        }
      })();
      const closeEvents = () => {
        controller.abort();
        cleanup();
      };

      return {
        id: turnId,
        requestTurnId: runTurnId,
        sessionId,
        runId,
        events,
        closeEvents,
        cancel: async (cancelInput) => {
          const shownThrough = shownThroughSeq;
          closeEvents();
          if (!options.cancelEndpoint) return { status: "cancelled" };
          const endpoint =
            typeof options.cancelEndpoint === "function"
              ? options.cancelEndpoint({
                  ...cancelInput,
                  sessionId,
                  turnId,
                  runId,
                })
              : options.cancelEndpoint;
          if (!endpoint) return { status: "unsupported" };
          const cancelHeaders = await resolveHeaders(options.headers, {
            sessionId,
            turnId,
          });
          if (!cancelHeaders.has("Content-Type")) {
            cancelHeaders.set("Content-Type", "application/json");
          }
          const cancelResponse = await fetchImpl(normalizeEndpoint(endpoint), {
            method: "POST",
            headers: cancelHeaders,
            credentials: options.credentials,
            body: JSON.stringify({
              sessionId,
              turnId,
              runId,
              reason: cancelInput?.reason ?? "user",
              metadata: cancelInput?.metadata,
              ...(shownThrough !== undefined
                ? { shownThroughSeq: shownThrough }
                : {}),
            }),
            signal: cancelInput?.abortSignal,
          });
          return cancelResponse.ok
            ? { status: "cancelled" }
            : {
                status: "unsupported",
                message: await readErrorText(cancelResponse),
              };
        },
      };
    };

    const continueTurn = options.continueTurn
      ? (continuation: AgentChatRuntimeContinueInput = {}) => {
          let previousTurnId = continuation.turnId;
          const previousTurn = previousTurnId
            ? previousTurns.get(previousTurnId)
            : latestTurn;
          if (!previousTurnId && previousTurn) {
            for (const [turnId, turn] of previousTurns) {
              if (turn === previousTurn) {
                previousTurnId = turnId;
                break;
              }
            }
          }
          const continuedTurn = options.continueTurn!({
            session: summary,
            continuation,
            previousTurn,
            startTurn,
          });
          return Promise.resolve(continuedTurn).then((result) => {
            if (previousTurn && previousTurnId) {
              forgetTurnContext(previousTurnId, previousTurn);
            }
            return result;
          });
        }
      : undefined;

    return {
      id: sessionId,
      runtimeId,
      threadId: input?.threadId,
      capabilities,
      sendMessage: startTurn,
      startTurn,
      ...(continueTurn ? { continueTurn } : {}),
      snapshot: () => ({
        ...summary,
        status: "idle",
        updatedAt: new Date().toISOString(),
        messages: input?.messages,
        resumeState: input?.resumeState,
      }),
      dispose: () => {
        previousTurns.clear();
        latestTurn = undefined;
      },
    };
  };

  const runtime: AgentChatRuntime<TEvent> = {
    id: runtimeId,
    kind: options.kind ?? "external-agent",
    label: options.label ?? "External agent",
    description: options.description,
    capabilities,
    createSession: createSessionObject,
    restoreSession: (snapshot) =>
      createSessionObject({
        id: snapshot.id,
        threadId: snapshot.threadId,
        title: snapshot.title,
        messages: snapshot.messages,
        resumeState: snapshot.resumeState,
        metadata: snapshot.metadata,
      }),
    sendMessage: async (input) => {
      const session = createSessionObject({
        id: input.sessionId,
        threadId: input.sessionId,
        metadata: input.metadata,
      });
      return session.startTurn(input);
    },
    subscribe: async (input) => {
      if (!options.resumeEndpoint) return (async function* () {})();
      const endpoint =
        typeof options.resumeEndpoint === "function"
          ? options.resumeEndpoint(input)
          : options.resumeEndpoint;
      if (!endpoint) return (async function* () {})();
      const headers = await resolveHeaders(options.headers, input);
      const response = await fetchImpl(normalizeEndpoint(endpoint), {
        headers,
        credentials: options.credentials,
        signal: input.abortSignal,
      });
      if (!response.ok) throw await readHttpRuntimeError(response);
      return streamResponseEvents(response, {
        sessionId: input.sessionId ?? "session",
        turnId: input.turnId,
        runId: input.runId,
        mapEvent,
      });
    },
    resume: async (input) => {
      const sessionId = input.sessionId ?? createRuntimeId("session");
      const events = runtime.subscribe
        ? await runtime.subscribe(input)
        : (async function* () {})();
      return {
        id: input.turnId,
        sessionId,
        runId: input.runId,
        events,
      };
    },
    cancel: async (input) => {
      if (!options.cancelEndpoint) return { status: "unsupported" };
      const endpoint =
        typeof options.cancelEndpoint === "function"
          ? options.cancelEndpoint(input)
          : options.cancelEndpoint;
      if (!endpoint) return { status: "unsupported" };
      const headers = await resolveHeaders(options.headers, input);
      if (!headers.has("Content-Type"))
        headers.set("Content-Type", "application/json");
      const response = await fetchImpl(normalizeEndpoint(endpoint), {
        method: "POST",
        headers,
        credentials: options.credentials,
        body: JSON.stringify(input),
        signal: input.abortSignal,
      });
      return response.ok
        ? { status: "cancelled" }
        : { status: "unsupported", message: await readErrorText(response) };
    },
  };

  return runtime;
}

/**
 * Earlier user attachments replay as a compact name, type, and safe durable URL.
 * Inline bytes and signed query strings never become chat history.
 */
function historyAttachmentStub(
  message: AgentChatRuntimeMessage,
  part: AgentChatRuntimeMessage["content"][number],
  currentAttachmentUrls: ReadonlySet<string> = new Set<string>(),
): string | undefined {
  if (message.role !== "user") return undefined;
  if (part.type !== "file" && part.type !== "image") return undefined;
  const url = durableHistoryAttachmentUrl(part.url);
  if (url && currentAttachmentUrls.has(url)) return undefined;
  const kind = part.type === "image" ? "image" : "file";
  const rawName = part.type === "image" ? part.alt : part.filename;
  const name = rawName
    ?.replace(/[\u0000-\u001f\u007f\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  const mediaType = part.mediaType
    ?.replace(/[\u0000-\u001f\u007f\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return `[attached: ${name || kind} ${mediaType || "unknown"} ${url || "no durable URL available"}]`;
}

function durableHistoryAttachmentUrl(
  value: string | undefined,
): string | undefined {
  if (!value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) {
    return undefined;
  }
  url.search = "";
  url.hash = "";
  const sanitized = url.toString();
  return sanitized.length <= 2_048 ? sanitized : undefined;
}

function historyImageReference(
  message: AgentChatRuntimeMessage,
  part: AgentChatRuntimeMessage["content"][number],
  currentAttachmentUrls: ReadonlySet<string> = new Set<string>(),
):
  | Extract<AgentChatStructuredContentPart, { type: "image-reference" }>
  | undefined {
  if (message.role !== "user" || part.type !== "image" || !part.url) {
    return undefined;
  }
  const url = durableHistoryAttachmentUrl(part.url);
  if (url && currentAttachmentUrls.has(url)) return undefined;
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(part.url);
  } catch (error) {
    if (error instanceof TypeError) return undefined;
    throw error;
  }
  if (parsedUrl.search || parsedUrl.hash) return undefined;
  if (!url) return undefined;

  const name = part.alt
    ?.replace(/[\u0000-\u001f\u007f\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  const mediaType = part.mediaType
    ?.replace(/[\u0000-\u001f\u007f\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return {
    type: "image-reference",
    url,
    ...(name ? { name } : {}),
    ...(mediaType ? { mediaType } : {}),
  };
}

/** Reasoning is the model's scratch work and is never replayed as history. */
function runtimeMessageText(
  message: AgentChatRuntimeMessage,
  currentAttachmentUrls: ReadonlySet<string> = new Set<string>(),
): string {
  return message.content
    .map((part) =>
      part.type === "text"
        ? part.text
        : (historyAttachmentStub(message, part, currentAttachmentUrls) ?? ""),
    )
    .filter(Boolean)
    .join("\n");
}

function isUserAsk(
  message: AgentChatRuntimeMessage,
  currentAttachmentUrls: ReadonlySet<string> = new Set<string>(),
): boolean {
  return (
    message.role === "user" &&
    message.content.some(
      (part) =>
        (part.type === "text" && part.text.trim()) ||
        historyAttachmentStub(message, part, currentAttachmentUrls) !==
          undefined,
    )
  );
}

function hasHistoryAttachment(
  message: AgentChatRuntimeMessage,
  currentAttachmentUrls: ReadonlySet<string> = new Set<string>(),
): boolean {
  return message.content.some(
    (part) =>
      historyAttachmentStub(message, part, currentAttachmentUrls) !== undefined,
  );
}

function currentTurnAttachmentUrls(
  attachments: readonly AgentChatRuntimeAttachment[] | undefined,
): Set<string> {
  return new Set(
    (attachments ?? [])
      .map((attachment) => durableHistoryAttachmentUrl(attachment.url))
      .filter((url): url is string => url !== undefined),
  );
}

function isSyntheticToolHistoryOmissionMessage(
  message: AgentChatRuntimeMessage,
): boolean {
  return (
    message.role === "assistant" &&
    (message.id === AGENTKIT_TOOL_HISTORY_OMISSION_MESSAGE_ID_PREFIX ||
      /^agentkit-tool-history-omission-\d+$/.test(message.id))
  );
}

function isUnstartedNativeHistoryMessage(
  message: AgentChatRuntimeMessage,
): boolean {
  if (message.role === "user" && message.status === "error") return true;
  if (message.role !== "user" && message.role !== "assistant") return false;
  const custom = asRecord(asRecord(message.metadata)?.custom);
  return custom?.[RUN_NOT_STARTED_METADATA_KEY] === true;
}

function isOmittedFromPersistedHistory(
  message: AgentChatRuntimeMessage,
): boolean {
  if (message.role !== "assistant") return false;
  const custom = asRecord(asRecord(message.metadata)?.custom);
  return (
    custom?.omitFromPersistedHistory === true ||
    message.content.some(
      (part) => asRecord(part)?.omitFromPersistedHistory === true,
    )
  );
}

function nativeHistorySourceMessages(
  messages: readonly AgentChatRuntimeMessage[] | undefined,
  currentPrompt: string,
): AgentChatRuntimeMessage[] {
  const source = messages ?? [];
  let currentPromptMessageIndex: number | undefined;
  for (let index = source.length - 1; index >= 0; index--) {
    const message = source[index]!;
    if (isSyntheticToolHistoryOmissionMessage(message)) continue;
    if (message.role !== "user") continue;
    if (!currentPrompt.trim()) {
      currentPromptMessageIndex = index;
    } else {
      const match = runtimeMessageTextMatches(
        message,
        currentPrompt,
        DEFAULT_STRUCTURED_HISTORY_LIMITS,
      );
      if (match.matches || !match.complete) currentPromptMessageIndex = index;
    }
    break;
  }
  return source.filter(
    (message, index) =>
      !isOmittedFromPersistedHistory(message) &&
      (index === currentPromptMessageIndex ||
        !isUnstartedNativeHistoryMessage(message)),
  );
}

function equivalentRuntimeContent(left: unknown, right: unknown): boolean {
  let remaining = 4096;
  const leftAncestors = new WeakSet<object>();
  const rightAncestors = new WeakSet<object>();
  const compare = (a: unknown, b: unknown, depth: number): boolean => {
    if (--remaining < 0 || depth > 64) return false;
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object")
      return false;
    const prototype = Object.getPrototypeOf(a);
    if (
      prototype !== Object.getPrototypeOf(b) ||
      (prototype !== Object.prototype &&
        prototype !== Array.prototype &&
        prototype !== null) ||
      leftAncestors.has(a) ||
      rightAncestors.has(b)
    )
      return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a) && (!Array.isArray(b) || a.length !== b.length))
      return false;
    const keys = Object.keys(a);
    if (keys.length > remaining || keys.length !== Object.keys(b).length)
      return false;
    leftAncestors.add(a);
    rightAncestors.add(b);
    try {
      return keys.every((key) => {
        const leftValue = Object.getOwnPropertyDescriptor(a, key);
        const rightValue = Object.getOwnPropertyDescriptor(b, key);
        return Boolean(
          leftValue &&
          rightValue &&
          rightValue.enumerable &&
          "value" in leftValue &&
          "value" in rightValue &&
          compare(leftValue.value, rightValue.value, depth + 1),
        );
      });
    } finally {
      leftAncestors.delete(a);
      rightAncestors.delete(b);
    }
  };
  return compare(left, right, 0);
}

function priorNativeHistoryMessages(
  messages: readonly AgentChatRuntimeMessage[] | undefined,
  currentPrompt: string,
) {
  const source = nativeHistorySourceMessages(messages, currentPrompt);
  let currentPromptMessageIndex: number | undefined;
  for (let index = source.length - 1; index >= 0; index--) {
    const message = source[index]!;
    if (isSyntheticToolHistoryOmissionMessage(message)) continue;
    if (message.role !== "user") continue;
    if (!currentPrompt.trim()) {
      currentPromptMessageIndex = index;
    } else {
      const match = runtimeMessageTextMatches(
        message,
        currentPrompt,
        DEFAULT_STRUCTURED_HISTORY_LIMITS,
      );
      if (match.matches || !match.complete) currentPromptMessageIndex = index;
    }
    break;
  }
  return source.filter(
    (message, index) =>
      index !== currentPromptMessageIndex &&
      (message.role === "user" || message.role === "assistant"),
  );
}

function nativeHistoryFromMessages(
  messages: readonly AgentChatRuntimeMessage[] | undefined,
  currentPrompt: string,
  currentAttachmentUrls: ReadonlySet<string>,
) {
  return priorNativeHistoryMessages(messages, currentPrompt)
    .filter(
      (message) => message.role === "user" || message.role === "assistant",
    )
    .map((message) => ({
      role: message.role as "user" | "assistant",
      content: runtimeMessageText(message, currentAttachmentUrls),
    }))
    .filter((message) => message.content.trim());
}

const MAX_LOADED_SKILL_SLUGS = 16;

function runtimeToolResultText(part: AgentChatRuntimeToolResultPart): string {
  if (typeof part.resultText === "string") return part.resultText;
  return typeof part.result === "string" ? part.result : "";
}

// Scans the whole thread because structured history is capped and drops older
// skill reads; the server rebuilds those pages from these slugs.
export function loadedSkillSlugsFromMessages(
  messages: readonly AgentChatRuntimeMessage[] | undefined,
): string[] {
  const slugByCallId = new Map<string, string>();
  const loaded: string[] = [];
  for (const message of messages ?? []) {
    if (isOmittedFromPersistedHistory(message)) continue;
    for (const part of message.content) {
      if (part.type === "tool-call" && part.toolName === "docs-search") {
        const slug = (part.input as { slug?: unknown } | undefined)?.slug;
        if (typeof slug === "string" && slug.startsWith("skill-")) {
          slugByCallId.set(part.toolCallId, slug);
        }
      } else if (part.type === "tool-result" && !part.isError) {
        const slug = slugByCallId.get(part.toolCallId);
        if (slug && runtimeToolResultText(part).startsWith("# Skill:")) {
          const index = loaded.indexOf(slug);
          if (index >= 0) loaded.splice(index, 1);
          loaded.push(slug);
        }
      }
    }
  }
  return loaded.slice(-MAX_LOADED_SKILL_SLUGS);
}

const MAX_TOOL_HISTORY_VALUE_BYTES = 64 * 1024;
const MAX_TOOL_HISTORY_SERIALIZATION_STEPS = 64 * 1024;
const MAX_TOOL_HISTORY_SERIALIZATION_DEPTH = 512;
const MAX_TOOL_HISTORY_CALLS = 64;
const MAX_ADDED_TOOL_HISTORY_BYTES = 256 * 1024;
const MAX_TOOL_HISTORY_RESULT_SUMMARY_BYTES = 4 * 1024;
const MAX_STRUCTURED_HISTORY_IMAGE_REFERENCES = 6;
const MAX_STRUCTURED_HISTORY_SOURCE_MESSAGES = 1024;
const MAX_STRUCTURED_HISTORY_PINNED_PROMPT_PARTS =
  MAX_STRUCTURED_HISTORY_SOURCE_MESSAGES;
const MAX_PINNED_PRIOR_USER_PROMPT_CHARS = 16 * 1024;
/** Above every other candidate, so the byte budget drops pinned asks last. */
const PINNED_USER_PROMPT_TEXT_PRIORITY = 4;

/**
 * How much earlier tool work a follow-up message carries. Unset fields keep
 * the defaults: 64 tool entries, 256 KiB in total, and 64 KiB per value.
 */
export interface StructuredHistoryLimits {
  /** Most tool calls (with their results) carried into a follow-up message. */
  readonly maxToolCalls?: number;
  /** Most bytes of tool calls, results and text carried into a follow-up message. */
  readonly maxBytes?: number;
  /** Largest single tool input or result kept whole; larger ones are replaced by a short omission note. */
  readonly maxValueBytes?: number;
}

interface ResolvedStructuredHistoryLimits {
  maxToolCalls: number;
  maxAddedBytes: number;
  maxValueBytes: number;
  toolSourceParts: number;
  textSourceParts: number;
  sourceScanSteps: number;
}

function positiveWholeNumber(
  value: number | undefined,
  fallback: number,
): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1
    ? value
    : fallback;
}

export function resolveStructuredHistoryLimits(
  configured?: StructuredHistoryLimits,
): ResolvedStructuredHistoryLimits {
  const maxToolCalls = positiveWholeNumber(
    configured?.maxToolCalls,
    MAX_TOOL_HISTORY_CALLS,
  );
  const maxAddedBytes = positiveWholeNumber(
    configured?.maxBytes,
    MAX_ADDED_TOOL_HISTORY_BYTES,
  );
  const maxValueBytes = Math.min(
    positiveWholeNumber(
      configured?.maxValueBytes,
      MAX_TOOL_HISTORY_VALUE_BYTES,
    ),
    maxAddedBytes,
  );
  const toolSourceParts = maxToolCalls * 2;
  const textSourceParts = maxToolCalls * 2;
  return {
    maxToolCalls,
    maxAddedBytes,
    maxValueBytes,
    toolSourceParts,
    textSourceParts,
    sourceScanSteps:
      (toolSourceParts +
        textSourceParts +
        MAX_STRUCTURED_HISTORY_IMAGE_REFERENCES +
        MAX_STRUCTURED_HISTORY_PINNED_PROMPT_PARTS) *
      4,
  };
}

const DEFAULT_STRUCTURED_HISTORY_LIMITS = resolveStructuredHistoryLimits();
const TOOL_INPUT_OMISSION_TEXT =
  "Tool input omitted from history because it could not be serialized.";

const TOOL_RESULT_OMISSION_TEXT =
  "Tool result omitted from history because it could not be serialized.";

const TOOL_INPUT_WORK_LIMIT_OMISSION_TEXT =
  "Tool input omitted from history because serialization exceeded its work limit.";
const TOOL_RESULT_WORK_LIMIT_OMISSION_TEXT =
  "Tool result omitted from history because serialization exceeded its work limit.";

function formatHistoryBytes(bytes: number): string {
  return bytes % 1024 === 0 ? `${bytes / 1024} KiB` : `${bytes} bytes`;
}
const toolInputSizeOmissionText = (limits: ResolvedStructuredHistoryLimits) =>
  `Tool input omitted from history because it exceeds ${formatHistoryBytes(limits.maxValueBytes)}.`;
const toolResultSizeOmissionText = (limits: ResolvedStructuredHistoryLimits) =>
  `Tool result omitted from history because it exceeds ${formatHistoryBytes(limits.maxValueBytes)}.`;
const toolCallMetadataOmissionText = (
  limits: ResolvedStructuredHistoryLimits,
) =>
  `Tool call omitted from history because its ID or name exceeds ${formatHistoryBytes(limits.maxValueBytes)}.`;
const toolResultMetadataOmissionText = (
  limits: ResolvedStructuredHistoryLimits,
) =>
  `Tool result omitted from history because its ID or name exceeds ${formatHistoryBytes(limits.maxValueBytes)}.`;
const toolHistoryOmissionText = (limits: ResolvedStructuredHistoryLimits) =>
  `Some history was omitted to keep structured history within ${formatHistoryBytes(limits.maxAddedBytes)} and ${limits.maxToolCalls} tool entries.`;

type StructuredToolHistoryPart = AgentChatStructuredMessage["content"][number];
type StructuredToolCallPart = Extract<
  StructuredToolHistoryPart,
  { type: "tool-call" }
>;
type StructuredTextPart = Extract<StructuredToolHistoryPart, { type: "text" }>;

interface StructuredToolHistoryCandidate {
  position: number;
  toolCallId: string;
  assistantParts: StructuredToolHistoryPart[];
  resultParts: StructuredToolHistoryPart[];
  isToolCall: boolean;
  priority: boolean;
}

interface StructuredToolHistoryResultReference {
  position: number;
  toolCallId: string;
  part: StructuredToolHistoryPart;
  priority: boolean;
}

interface StructuredTextHistoryCandidate {
  position: number;
  role: "user" | "assistant";
  parts: StructuredTextPart[];
  priority: number;
}

type StructuredHistoryCandidate =
  | {
      kind: "tool";
      position: number;
      candidate: StructuredToolHistoryCandidate;
    }
  | {
      kind: "text";
      position: number;
      candidate: StructuredTextHistoryCandidate;
    };

function structuredHistoryProjection(
  history: AgentChatStructuredMessage[],
  optionalParts: Set<StructuredToolHistoryPart>,
  retainedParts: Set<StructuredToolHistoryPart>,
  sourceHistoryOmitted: boolean,
  limits: ResolvedStructuredHistoryLimits,
): AgentChatStructuredMessage[] {
  const projection: AgentChatStructuredMessage[] = [];
  let omittedHistory = sourceHistoryOmitted;
  for (const message of history) {
    const content: AgentChatStructuredMessage["content"] = [];
    for (const part of message.content) {
      if (!optionalParts.has(part) || retainedParts.has(part)) {
        content.push(part);
      } else {
        omittedHistory = true;
      }
    }
    if (content.length) projection.push({ role: message.role, content });
  }
  if (omittedHistory) {
    projection.push({
      role: "assistant",
      content: [{ type: "text", text: toolHistoryOmissionText(limits) }],
    });
  }
  return projection;
}

function structuredHistoryPartByteCost(
  role: "user" | "assistant",
  part: StructuredToolHistoryPart,
  limits: ResolvedStructuredHistoryLimits,
): number {
  // Treat each part as a standalone message so the sum bounds grouped output.
  const serialization = boundedJsonStringify(part, limits.maxAddedBytes);
  if (serialization.status !== "serialized") {
    return limits.maxAddedBytes + 1;
  }
  const envelopeBytes = new TextEncoder().encode(
    JSON.stringify([{ role, content: [] }]),
  ).byteLength;
  const partBytes = new TextEncoder().encode(
    serialization.serialized,
  ).byteLength;
  return envelopeBytes + partBytes;
}

function structuredToolHistoryCandidateByteCost(
  candidate: StructuredToolHistoryCandidate,
  limits: ResolvedStructuredHistoryLimits,
): number {
  return (
    candidate.assistantParts.reduce(
      (bytes, part) =>
        bytes + structuredHistoryPartByteCost("assistant", part, limits),
      0,
    ) +
    candidate.resultParts.reduce(
      (bytes, part) =>
        bytes + structuredHistoryPartByteCost("user", part, limits),
      0,
    )
  );
}

function approvedToolHistoryParts(
  history: AgentChatStructuredMessage[],
  askId: string,
): {
  call?: Extract<AgentChatStructuredContentPart, { type: "tool-call" }>;
  result?: Extract<AgentChatStructuredContentPart, { type: "tool-result" }>;
} {
  let call:
    | Extract<AgentChatStructuredContentPart, { type: "tool-call" }>
    | undefined;
  let result:
    | Extract<AgentChatStructuredContentPart, { type: "tool-result" }>
    | undefined;
  for (const message of history) {
    for (const part of message.content) {
      if (
        message.role === "assistant" &&
        part.type === "tool-call" &&
        part.approvalAskId === askId
      ) {
        call = part;
      } else if (
        message.role === "user" &&
        part.type === "tool-result" &&
        part.approvalPause === true &&
        part.approvalAskId === askId
      ) {
        result = part;
      }
    }
  }
  return { call, result };
}

function approvedToolHistoryError(
  code:
    | "approved_tool_call_history_ambiguous"
    | "approved_tool_call_history_missing"
    | "approved_tool_call_input_unavailable"
    | "http_413",
  status: 413 | 422,
): Error {
  return Object.assign(
    new Error(
      status === 413 ? CHAT_REQUEST_TOO_LARGE_MESSAGE : "The agent run failed.",
    ),
    { code, status, retryable: false },
  );
}

function assertApprovedToolHistory(
  history: AgentChatStructuredMessage[],
  askIds: readonly string[],
  status: 413 | 422,
): void {
  for (const askId of askIds) {
    const { call, result } = approvedToolHistoryParts(history, askId);
    if (!call || !result) {
      if (status === 413) throw approvedToolHistoryError("http_413", 413);
      throw approvedToolHistoryError("approved_tool_call_history_missing", 422);
    }
    if (!Object.prototype.hasOwnProperty.call(call, "input")) {
      throw approvedToolHistoryError("http_413", 413);
    }
  }
}

function structuredTextHistoryCandidateByteCost(
  candidate: StructuredTextHistoryCandidate,
  limits: ResolvedStructuredHistoryLimits,
): number {
  return candidate.parts.reduce(
    (bytes, part) =>
      bytes + structuredHistoryPartByteCost(candidate.role, part, limits),
    0,
  );
}

const TOOL_HISTORY_VALUE_SIZE_LIMIT_EXCEEDED = Symbol(
  "tool history value size limit exceeded",
);
const TOOL_HISTORY_SERIALIZATION_STEP_LIMIT_EXCEEDED = Symbol(
  "tool history serialization step limit exceeded",
);

function jsonStringByteLengthWithinLimit(
  value: string,
  limit: number,
): number | undefined {
  let bytes = 2;
  if (bytes > limit) return undefined;
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code === 0x22 || code === 0x5c) {
      bytes += 2;
    } else if (
      code === 0x08 ||
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0c ||
      code === 0x0d
    ) {
      bytes += 2;
    } else if (code < 0x20) {
      bytes += 6;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        index++;
      } else {
        bytes += 6;
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      bytes += 6;
    } else if (code <= 0x7f) {
      bytes++;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else {
      bytes += 3;
    }
    if (bytes > limit) return undefined;
  }
  return bytes;
}

function exceedsToolHistoryValueLimit(
  value: string,
  limits: ResolvedStructuredHistoryLimits,
): boolean {
  return (
    jsonStringByteLengthWithinLimit(value, limits.maxValueBytes) === undefined
  );
}

type BoundedJsonStringifyResult =
  | { status: "serialized"; serialized: string }
  | { status: "too-large" }
  | { status: "too-complex" }
  | { status: "unserializable" };

function boxedJsonPrimitive(
  value: object,
):
  | { boxed: true; value: string | number | boolean | bigint }
  | { boxed: false } {
  try {
    return { boxed: true, value: String.prototype.valueOf.call(value) };
  } catch {
    // coercion-ok: A brand mismatch is expected while probing boxed primitives.
    // Try the other boxed primitive types.
  }
  try {
    return { boxed: true, value: Number.prototype.valueOf.call(value) };
  } catch {
    // coercion-ok: A brand mismatch is expected while probing boxed primitives.
    // Try the other boxed primitive types.
  }
  try {
    return { boxed: true, value: Boolean.prototype.valueOf.call(value) };
  } catch {
    // coercion-ok: A brand mismatch is expected while probing boxed primitives.
    // Try BigInt wrappers when available.
  }
  if (typeof BigInt !== "undefined") {
    try {
      return { boxed: true, value: BigInt.prototype.valueOf.call(value) };
    } catch {
      // coercion-ok: A brand mismatch means this value is not a BigInt wrapper.
      // This is an ordinary object or another wrapper type.
    }
  }
  return { boxed: false };
}

function boundedJsonStringify(
  value: unknown,
  maxBytes: number,
): BoundedJsonStringifyResult {
  let bytes = 0;
  let steps = 0;
  const chunks: string[] = [];
  const activeContainers = new Set<object>();
  const addRaw = (text: string, count = text.length) => {
    bytes += count;
    if (bytes > maxBytes) throw TOOL_HISTORY_VALUE_SIZE_LIMIT_EXCEEDED;
    chunks.push(text);
  };
  const addJsonString = (string: string) => {
    const stringBytes = jsonStringByteLengthWithinLimit(
      string,
      maxBytes - bytes,
    );
    if (stringBytes === undefined) {
      throw TOOL_HISTORY_VALUE_SIZE_LIMIT_EXCEEDED;
    }
    bytes += stringBytes;
    chunks.push(JSON.stringify(string)!);
  };
  const isOmittedJsonValue = (current: unknown) =>
    current === undefined ||
    typeof current === "function" ||
    typeof current === "symbol";
  const countStep = () => {
    steps++;
    if (steps > MAX_TOOL_HISTORY_SERIALIZATION_STEPS) {
      throw TOOL_HISTORY_SERIALIZATION_STEP_LIMIT_EXCEEDED;
    }
  };
  // JSON hooks run synchronously; this budget can limit traversal, not hook work.
  const prepareValue = (current: unknown, key: string): unknown => {
    if (
      (typeof current === "object" && current !== null) ||
      typeof current === "function" ||
      typeof current === "bigint"
    ) {
      const toJSON = (current as { toJSON?: unknown }).toJSON;
      if (typeof toJSON === "function") {
        current = Reflect.apply(toJSON, current, [key]);
      }
    }
    if (typeof current !== "object" || current === null) return current;
    const boxed = boxedJsonPrimitive(current);
    return boxed.boxed ? boxed.value : current;
  };

  type Parent = { kind: "array" | "object"; emit: () => void };
  const writeValue = (
    input: unknown,
    key: string,
    parent?: Parent,
    readInput?: () => unknown,
    depth = 0,
  ): boolean => {
    countStep();
    if (depth > MAX_TOOL_HISTORY_SERIALIZATION_DEPTH) {
      throw TOOL_HISTORY_SERIALIZATION_STEP_LIMIT_EXCEEDED;
    }
    const current = prepareValue(readInput ? readInput() : input, key);
    if (isOmittedJsonValue(current)) {
      if (parent?.kind === "array") {
        parent.emit();
        addRaw("null");
        return true;
      }
      return false;
    }

    parent?.emit();
    if (current === null) {
      addRaw("null");
      return true;
    }
    if (typeof current === "string") {
      addJsonString(current);
      return true;
    }
    if (typeof current === "number") {
      addRaw(JSON.stringify(current)!);
      return true;
    }
    if (typeof current === "boolean") {
      addRaw(current ? "true" : "false");
      return true;
    }
    if (typeof current === "bigint") {
      throw new TypeError("BigInt is not JSON serializable");
    }
    if (typeof current !== "object") return true;
    if (activeContainers.has(current)) {
      throw new TypeError("Converting circular structure to JSON");
    }

    activeContainers.add(current);
    try {
      if (Array.isArray(current)) {
        addRaw("[");
        let emitted = 0;
        const array = current as unknown[];
        const length = array.length;
        for (let index = 0; index < length; index++) {
          writeValue(
            undefined,
            String(index),
            {
              kind: "array",
              emit: () => {
                if (emitted > 0) addRaw(",");
                emitted++;
              },
            },
            () => array[index],
            depth + 1,
          );
        }
        addRaw("]");
        return true;
      }

      addRaw("{");
      let emitted = 0;
      const prototype = Object.getPrototypeOf(current);
      let inheritedEnumerableKeys = prototype !== null;
      if (prototype === Object.prototype) {
        inheritedEnumerableKeys = false;
        for (const _propertyKey in Object.prototype) {
          inheritedEnumerableKeys = true;
          break;
        }
      }
      // This avoids an Object.keys array, though engines may still enumerate internally and Proxy traps remain synchronous.
      for (const propertyKey in current) {
        countStep();
        if (
          inheritedEnumerableKeys &&
          !Object.prototype.hasOwnProperty.call(current, propertyKey)
        ) {
          continue;
        }
        writeValue(
          undefined,
          propertyKey,
          {
            kind: "object",
            emit: () => {
              if (emitted > 0) addRaw(",");
              addJsonString(propertyKey);
              addRaw(":");
              emitted++;
            },
          },
          () => (current as Record<string, unknown>)[propertyKey],
          depth + 1,
        );
      }
      addRaw("}");
      return true;
    } finally {
      activeContainers.delete(current);
    }
  };

  try {
    return writeValue(value, "")
      ? { status: "serialized", serialized: chunks.join("") }
      : { status: "unserializable" };
  } catch (error) {
    if (error === TOOL_HISTORY_VALUE_SIZE_LIMIT_EXCEEDED) {
      return { status: "too-large" };
    }
    if (error === TOOL_HISTORY_SERIALIZATION_STEP_LIMIT_EXCEEDED) {
      return { status: "too-complex" };
    }
    return { status: "unserializable" };
  }
}

function toolInputForStructuredHistory(
  input: unknown,
  maxBytes: number,
  limits: ResolvedStructuredHistoryLimits,
): { input: unknown } | { omissionText: string } {
  const serialization = boundedJsonStringify(input, maxBytes);
  if (serialization.status === "too-large") {
    return { omissionText: toolInputSizeOmissionText(limits) };
  }
  if (serialization.status === "too-complex") {
    return { omissionText: TOOL_INPUT_WORK_LIMIT_OMISSION_TEXT };
  }
  if (serialization.status === "unserializable") {
    return { omissionText: TOOL_INPUT_OMISSION_TEXT };
  }
  return { input: JSON.parse(serialization.serialized) as unknown };
}

function toolResultOmissionWithSummary(
  omissionText: string,
  resultText: string | undefined,
  limits: ResolvedStructuredHistoryLimits,
): string {
  if (
    !resultText ||
    jsonStringByteLengthWithinLimit(
      resultText,
      MAX_TOOL_HISTORY_RESULT_SUMMARY_BYTES,
    ) === undefined ||
    !resultText.trim()
  ) {
    return omissionText;
  }
  const content = `${omissionText}\n${resultText}`;
  return exceedsToolHistoryValueLimit(content, limits) ? omissionText : content;
}

function toolResultForStructuredHistory(
  result: unknown,
  resultText: string | undefined,
  limits: ResolvedStructuredHistoryLimits,
): string {
  let content: string;
  if (result === undefined) {
    content = resultText ?? "No tool result was recorded.";
  } else {
    if (typeof result === "string") {
      content = result;
    } else {
      const serialization = boundedJsonStringify(result, limits.maxValueBytes);
      if (serialization.status === "too-large") {
        return toolResultOmissionWithSummary(
          toolResultSizeOmissionText(limits),
          resultText,
          limits,
        );
      }
      if (serialization.status === "too-complex") {
        return toolResultOmissionWithSummary(
          TOOL_RESULT_WORK_LIMIT_OMISSION_TEXT,
          resultText,
          limits,
        );
      }
      if (serialization.status === "unserializable") {
        return toolResultOmissionWithSummary(
          TOOL_RESULT_OMISSION_TEXT,
          resultText,
          limits,
        );
      }
      content = serialization.serialized;
    }
    if (result !== undefined && resultText) {
      const contentBytes = jsonStringByteLengthWithinLimit(
        content,
        limits.maxValueBytes,
      );
      const resultTextBytes = jsonStringByteLengthWithinLimit(
        resultText,
        limits.maxValueBytes,
      );
      if (
        contentBytes === undefined ||
        resultTextBytes === undefined ||
        contentBytes + resultTextBytes > limits.maxValueBytes
      ) {
        return toolResultOmissionWithSummary(
          toolResultSizeOmissionText(limits),
          resultText,
          limits,
        );
      }
      content = `${content}\n${resultText}`;
    }
    if (exceedsToolHistoryValueLimit(content, limits)) {
      return toolResultOmissionWithSummary(
        toolResultSizeOmissionText(limits),
        resultText,
        limits,
      );
    }
  }
  return exceedsToolHistoryValueLimit(content, limits)
    ? toolResultOmissionWithSummary(
        toolResultSizeOmissionText(limits),
        resultText,
        limits,
      )
    : content;
}

function boundStructuredToolHistory(
  structuredHistory: AgentChatStructuredMessage[],
  callCandidates: StructuredToolHistoryCandidate[],
  resultReferences: StructuredToolHistoryResultReference[],
  textCandidates: StructuredTextHistoryCandidate[],
  toolHistoryParts: Set<StructuredToolHistoryPart>,
  textHistoryParts: Set<StructuredToolHistoryPart>,
  sourceHistoryOmitted: boolean,
  limits: ResolvedStructuredHistoryLimits,
): AgentChatStructuredMessage[] {
  const candidatesByCallId = new Map<
    string,
    StructuredToolHistoryCandidate[]
  >();
  for (const candidate of callCandidates) {
    if (!candidate.isToolCall) continue;
    const candidates = candidatesByCallId.get(candidate.toolCallId) ?? [];
    candidates.push(candidate);
    candidatesByCallId.set(candidate.toolCallId, candidates);
  }

  const candidates: StructuredHistoryCandidate[] = callCandidates.map(
    (candidate) => ({
      kind: "tool",
      position: candidate.position,
      candidate,
    }),
  );
  for (const result of resultReferences) {
    const matchingCalls = candidatesByCallId.get(result.toolCallId) ?? [];
    let matchingCall: StructuredToolHistoryCandidate | undefined;
    for (let index = matchingCalls.length - 1; index >= 0; index--) {
      const candidate = matchingCalls[index]!;
      if (candidate.position < result.position) {
        matchingCall = candidate;
        break;
      }
    }
    if (matchingCall) {
      matchingCall.resultParts.push(result.part);
      matchingCall.priority ||= result.priority;
      continue;
    }
    candidates.push({
      kind: "tool",
      position: result.position,
      candidate: {
        position: result.position,
        toolCallId: result.toolCallId,
        assistantParts: [],
        resultParts: [result.part],
        isToolCall: false,
        priority: result.priority,
      },
    });
  }
  candidates.push(
    ...textCandidates.map((candidate) => ({
      kind: "text" as const,
      position: candidate.position,
      candidate,
    })),
  );
  candidates.sort((left, right) => {
    const candidatePriority = (candidate: StructuredHistoryCandidate) =>
      candidate.kind === "tool"
        ? candidate.candidate.priority
          ? 3
          : 0
        : candidate.candidate.priority;
    const leftPriority = candidatePriority(left);
    const rightPriority = candidatePriority(right);
    return leftPriority - rightPriority || left.position - right.position;
  });

  const retainedParts = new Set<StructuredToolHistoryPart>();
  let selectedToolHistoryCount = 0;
  let selectedBytes = 0;
  const optionalParts = new Set<StructuredToolHistoryPart>([
    ...toolHistoryParts,
    ...textHistoryParts,
  ]);
  const omissionMarkerBytes = structuredHistoryPartByteCost(
    "assistant",
    {
      type: "text",
      text: toolHistoryOmissionText(limits),
    },
    limits,
  );

  for (let index = candidates.length - 1; index >= 0; index--) {
    const candidate = candidates[index]!;
    const toolCandidate =
      candidate.kind === "tool" ? candidate.candidate : undefined;
    if (toolCandidate && selectedToolHistoryCount >= limits.maxToolCalls) {
      continue;
    }

    const candidateBytes =
      toolCandidate !== undefined
        ? structuredToolHistoryCandidateByteCost(toolCandidate, limits)
        : candidate.kind === "text"
          ? structuredTextHistoryCandidateByteCost(candidate.candidate, limits)
          : 0;
    if (
      selectedBytes + candidateBytes + omissionMarkerBytes >
      limits.maxAddedBytes
    ) {
      continue;
    }

    selectedBytes += candidateBytes;
    if (toolCandidate) {
      for (const part of toolCandidate.assistantParts) retainedParts.add(part);
      for (const part of toolCandidate.resultParts) retainedParts.add(part);
      selectedToolHistoryCount++;
    } else if (candidate.kind === "text") {
      for (const part of candidate.candidate.parts) retainedParts.add(part);
    }
  }

  return structuredHistoryProjection(
    structuredHistory,
    optionalParts,
    retainedParts,
    sourceHistoryOmitted,
    limits,
  );
}

type StructuredHistorySourcePart =
  | AgentChatRuntimeMessage["content"][number]
  | Extract<AgentChatStructuredContentPart, { type: "image-reference" }>;

interface StructuredHistorySourceMessage {
  message: AgentChatRuntimeMessage;
  parts: StructuredHistorySourcePart[];
  priority: boolean;
  textPriority: number;
}

interface StructuredHistorySourceBoundary {
  list: "messages" | "supplemental";
  messageIndex: number;
  partIndex: number;
}

interface BoundedStructuredHistorySources {
  messages: StructuredHistorySourceMessage[];
  omitted: boolean;
  toolHistoryOmitted: boolean;
  hasAttachmentHistory: boolean;
  toolBoundary?: StructuredHistorySourceBoundary;
  currentPromptMessageIndex?: number;
}

function runtimeMessageTextMatches(
  message: AgentChatRuntimeMessage,
  expected: string,
  limits: ResolvedStructuredHistoryLimits,
): { matches: boolean; complete: boolean } {
  let offset = 0;
  let hasText = false;
  let scannedParts = 0;
  for (const part of message.content) {
    if (scannedParts >= limits.sourceScanSteps) {
      return { matches: true, complete: false };
    }
    scannedParts++;
    if (part.type !== "text") continue;
    if (!part.text) continue;
    if (hasText) {
      if (expected[offset] !== "\n") return { matches: false, complete: true };
      offset++;
    }
    if (!expected.startsWith(part.text, offset)) {
      return { matches: false, complete: true };
    }
    offset += part.text.length;
    hasText = true;
  }
  return { matches: hasText && offset === expected.length, complete: true };
}

function boundedStructuredHistorySources(
  messages: readonly AgentChatRuntimeMessage[] | undefined,
  currentPrompt: string,
  supplementalMessages: readonly AgentChatRuntimeMessage[],
  currentAttachmentUrls: ReadonlySet<string>,
  limits: ResolvedStructuredHistoryLimits,
): BoundedStructuredHistorySources {
  const historyMessages = messages ?? [];
  let currentPromptMessageIndex: number | undefined;
  let currentPromptScanLimited = false;
  let omitted = false;
  let toolHistoryOmitted = false;
  let visitedMessages = 0;
  for (let index = historyMessages.length - 1; index >= 0; index--) {
    const message = historyMessages[index]!;
    if (message.role === "assistant") continue;
    if (visitedMessages >= MAX_STRUCTURED_HISTORY_SOURCE_MESSAGES) {
      currentPromptScanLimited = true;
      omitted = true;
      toolHistoryOmitted = true;
      break;
    }
    visitedMessages++;
    if (message.role !== "user") continue;
    if (!currentPrompt.trim()) {
      currentPromptMessageIndex = index;
    } else {
      const match = runtimeMessageTextMatches(
        message,
        currentPrompt,
        DEFAULT_STRUCTURED_HISTORY_LIMITS,
      );
      if (match.matches) currentPromptMessageIndex = index;
      if (!match.complete) {
        omitted = true;
        toolHistoryOmitted = true;
        currentPromptMessageIndex = index;
      }
    }
    break;
  }

  let firstUserPromptMessageIndex: number | undefined;
  const attachmentPromptMessageIndices: number[] = [];
  const firstPromptScanEnd = Math.min(
    historyMessages.length,
    MAX_STRUCTURED_HISTORY_SOURCE_MESSAGES,
  );
  for (let index = 0; index < firstPromptScanEnd; index++) {
    if (index === currentPromptMessageIndex) continue;
    const message = historyMessages[index]!;
    if (
      currentPromptScanLimited &&
      currentPrompt.trim() &&
      message.role === "user" &&
      runtimeMessageTextMatches(message, currentPrompt, limits).matches
    ) {
      continue;
    }
    if (isUserAsk(message, currentAttachmentUrls)) {
      firstUserPromptMessageIndex = index;
      break;
    }
  }
  const historyWindowStart = Math.max(
    0,
    historyMessages.length - MAX_STRUCTURED_HISTORY_SOURCE_MESSAGES,
  );
  for (
    let index = historyWindowStart;
    index < historyMessages.length;
    index++
  ) {
    if (index === currentPromptMessageIndex) continue;
    if (hasHistoryAttachment(historyMessages[index]!, currentAttachmentUrls)) {
      attachmentPromptMessageIndices.push(index);
    }
  }

  let previousUserPromptMessageIndex: number | undefined;
  const previousPromptScanStart = Math.max(
    0,
    historyMessages.length - MAX_STRUCTURED_HISTORY_SOURCE_MESSAGES,
  );
  for (
    let index = historyMessages.length - 1;
    index >= previousPromptScanStart;
    index--
  ) {
    if (index === currentPromptMessageIndex) continue;
    if (isUserAsk(historyMessages[index]!, currentAttachmentUrls)) {
      previousUserPromptMessageIndex = index;
      break;
    }
  }
  // The first ask, latest prior ask, and attachment turns stay in the window
  // however long the agentic tail after them grows.
  const pinnedUserPromptMessageIndices = new Set(
    [
      firstUserPromptMessageIndex,
      previousUserPromptMessageIndex,
      ...attachmentPromptMessageIndices,
    ].filter((index): index is number => index !== undefined),
  );
  const nonAttachmentPinnedPromptCount = [
    firstUserPromptMessageIndex,
    previousUserPromptMessageIndex,
  ].filter(
    (index, position, indexes) =>
      index !== undefined &&
      !attachmentPromptMessageIndices.includes(index) &&
      indexes.indexOf(index) === position,
  ).length;
  const regularTextPartLimit = Math.max(
    0,
    limits.textSourceParts - nonAttachmentPinnedPromptCount,
  );
  const selectedTextPartLimit =
    regularTextPartLimit + pinnedUserPromptMessageIndices.size;

  const selectedReversed: StructuredHistorySourceMessage[] = [];
  const pinnedPromptsAdded = new Set<number>();
  const selectedImageParts = new Set<
    AgentChatRuntimeMessage["content"][number]
  >();
  let selectedToolPartCount = 0;
  let selectedTextPartCount = 0;
  let selectedRegularTextPartCount = 0;
  let selectedImagePartCount = 0;
  const selectedImageUrls = new Set<string>();
  let scannedPartCount = 0;
  let visitedMessageCount = 0;
  let toolBoundary: StructuredHistorySourceBoundary | undefined;
  let stop = false;
  const addPinnedPromptText = (
    parts: StructuredHistorySourcePart[],
    messageIndex: number,
  ): void => {
    pinnedPromptsAdded.add(messageIndex);
    const message = historyMessages[messageIndex]!;
    let text = runtimeMessageText(message, currentAttachmentUrls);
    if (
      messageIndex === previousUserPromptMessageIndex &&
      messageIndex !== firstUserPromptMessageIndex &&
      !hasHistoryAttachment(message, currentAttachmentUrls) &&
      text.length > MAX_PINNED_PRIOR_USER_PROMPT_CHARS
    ) {
      omitted = true;
      text = `${text.slice(0, MAX_PINNED_PRIOR_USER_PROMPT_CHARS)}\n[Earlier user message truncated in history.]`;
    }
    if (!text.trim()) return;
    if (selectedTextPartCount >= selectedTextPartLimit) {
      omitted = true;
      return;
    }
    selectedTextPartCount++;
    parts.push({ type: "text", text });
  };
  const addImageReference = (
    parts: StructuredHistorySourcePart[],
    message: AgentChatRuntimeMessage,
    part: AgentChatRuntimeMessage["content"][number],
  ): void => {
    const reference = historyImageReference(
      message,
      part,
      currentAttachmentUrls,
    );
    if (!reference || selectedImageParts.has(part)) return;
    // History is walked newest-first, so the first reference to a URL keeps the newest metadata.
    if (selectedImageUrls.has(reference.url)) return;
    if (selectedImagePartCount >= MAX_STRUCTURED_HISTORY_IMAGE_REFERENCES) {
      omitted = true;
      return;
    }
    selectedImageParts.add(part);
    selectedImageUrls.add(reference.url);
    selectedImagePartCount++;
    parts.push(reference);
  };
  const visitMessage = (
    message: AgentChatRuntimeMessage,
    list: StructuredHistorySourceBoundary["list"],
    messageIndex: number,
  ): void => {
    if (visitedMessageCount >= MAX_STRUCTURED_HISTORY_SOURCE_MESSAGES) {
      omitted = true;
      toolHistoryOmitted = true;
      toolBoundary ??= {
        list,
        messageIndex,
        partIndex: message.content.length - 1,
      };
      stop = true;
      return;
    }
    visitedMessageCount++;
    if (message.role !== "user" && message.role !== "assistant") return;
    const isPinnedUserPrompt =
      list === "messages" && pinnedUserPromptMessageIndices.has(messageIndex);
    const partsReversed: StructuredHistorySourcePart[] = [];
    for (
      let partIndex = message.content.length - 1;
      partIndex >= 0;
      partIndex--
    ) {
      const part = message.content[partIndex]!;
      if (part.type === "reasoning") continue;
      if (scannedPartCount >= limits.sourceScanSteps) {
        omitted = true;
        toolHistoryOmitted = true;
        toolBoundary ??= { list, messageIndex, partIndex };
        stop = true;
        break;
      }
      scannedPartCount++;
      const attachmentStub = historyAttachmentStub(
        message,
        part,
        currentAttachmentUrls,
      );
      const imageReference = historyImageReference(
        message,
        part,
        currentAttachmentUrls,
      );
      if (imageReference) addImageReference(partsReversed, message, part);
      const isToolPart =
        (part.type === "tool-call" && message.role === "assistant") ||
        part.type === "tool-result";
      const isTextPart = part.type === "text" || attachmentStub !== undefined;
      if (!isToolPart && !isTextPart) continue;
      if (isPinnedUserPrompt && isTextPart) {
        if (!pinnedPromptsAdded.has(messageIndex)) {
          addPinnedPromptText(partsReversed, messageIndex);
        }
        addImageReference(partsReversed, message, part);
        continue;
      }
      if (
        selectedToolPartCount >= limits.toolSourceParts &&
        selectedTextPartCount >= selectedTextPartLimit
      ) {
        omitted = true;
        toolHistoryOmitted = true;
        toolBoundary ??= { list, messageIndex, partIndex };
        stop = true;
        break;
      }
      if (isToolPart) {
        if (selectedToolPartCount >= limits.toolSourceParts) {
          omitted = true;
          toolHistoryOmitted = true;
          toolBoundary ??= { list, messageIndex, partIndex };
          continue;
        }
        selectedToolPartCount++;
      } else {
        if (selectedRegularTextPartCount >= regularTextPartLimit) {
          omitted = true;
          continue;
        }
        selectedTextPartCount++;
        selectedRegularTextPartCount++;
      }
      partsReversed.push(
        attachmentStub === undefined
          ? part
          : { type: "text", text: attachmentStub },
      );
    }
    if (partsReversed.length) {
      selectedReversed.push({
        message,
        parts: partsReversed.reverse(),
        priority: list === "supplemental",
        textPriority: isPinnedUserPrompt
          ? PINNED_USER_PROMPT_TEXT_PRIORITY
          : list === "supplemental"
            ? 1
            : 0,
      });
    }
  };

  for (
    let index = supplementalMessages.length - 1;
    index >= 0 && !stop;
    index--
  ) {
    visitMessage(supplementalMessages[index]!, "supplemental", index);
  }
  for (let index = historyMessages.length - 1; index >= 0 && !stop; index--) {
    if (index === currentPromptMessageIndex) continue;
    visitMessage(historyMessages[index]!, "messages", index);
  }
  // The newest-first scan stops long before the first turns of a long agentic
  // thread; the pinned asks it never reached are replayed anyway.
  for (const index of [...pinnedUserPromptMessageIndices].sort(
    (left, right) => right - left,
  )) {
    if (pinnedPromptsAdded.has(index)) continue;
    const parts: StructuredHistorySourcePart[] = [];
    addPinnedPromptText(parts, index);
    const message = historyMessages[index]!;
    for (const part of message.content) {
      if (scannedPartCount >= limits.sourceScanSteps) {
        omitted = true;
        toolHistoryOmitted = true;
        break;
      }
      scannedPartCount++;
      addImageReference(parts, message, part);
    }
    if (parts.length) {
      selectedReversed.push({
        message: historyMessages[index]!,
        parts,
        priority: false,
        textPriority: PINNED_USER_PROMPT_TEXT_PRIORITY,
      });
    }
  }

  return {
    messages: selectedReversed.reverse(),
    omitted,
    toolHistoryOmitted,
    hasAttachmentHistory: attachmentPromptMessageIndices.length > 0,
    ...(toolBoundary ? { toolBoundary } : {}),
    ...(currentPromptMessageIndex !== undefined
      ? { currentPromptMessageIndex }
      : {}),
  };
}

interface BoundaryToolCallScan {
  matchedIds: Set<string>;
  complete: boolean;
}

function precedingToolCallIds(
  messages: readonly AgentChatRuntimeMessage[] | undefined,
  supplementalMessages: readonly AgentChatRuntimeMessage[],
  sources: BoundedStructuredHistorySources,
  wantedIds: Set<string>,
  supplementalToolHistoryOmitted: boolean,
  limits: ResolvedStructuredHistoryLimits,
): BoundaryToolCallScan {
  const matchedIds = new Set<string>();
  const remainingIds = new Set(wantedIds);
  const boundary = sources.toolBoundary;
  if (!sources.toolHistoryOmitted || !boundary || !remainingIds.size) {
    return { matchedIds, complete: !sources.toolHistoryOmitted };
  }

  let visitedMessages = 0;
  let scannedParts = 0;
  let complete = true;
  const scanMessage = (
    message: AgentChatRuntimeMessage,
    fromPartIndex: number,
  ): boolean => {
    if (visitedMessages >= MAX_STRUCTURED_HISTORY_SOURCE_MESSAGES) {
      complete = false;
      return false;
    }
    visitedMessages++;
    for (
      let partIndex = Math.min(fromPartIndex, message.content.length - 1);
      partIndex >= 0 && remainingIds.size > 0;
      partIndex--
    ) {
      if (scannedParts >= limits.sourceScanSteps) {
        complete = false;
        return false;
      }
      scannedParts++;
      if (message.role !== "assistant") continue;
      const part = message.content[partIndex]!;
      if (part.type === "tool-call" && remainingIds.delete(part.toolCallId)) {
        matchedIds.add(part.toolCallId);
      }
    }
    return true;
  };
  const scanList = (
    source: readonly AgentChatRuntimeMessage[],
    beforeIndex: number,
    currentPromptMessageIndex?: number,
  ): boolean => {
    for (
      let index = beforeIndex;
      index >= 0 && remainingIds.size > 0;
      index--
    ) {
      if (index === currentPromptMessageIndex) continue;
      if (!scanMessage(source[index]!, source[index]!.content.length - 1)) {
        return false;
      }
    }
    return true;
  };

  if (boundary.list === "supplemental") {
    const boundedSupplemental = supplementalMessages[boundary.messageIndex];
    if (
      boundedSupplemental &&
      !scanMessage(boundedSupplemental, boundary.partIndex)
    ) {
      return { matchedIds, complete: false };
    }
    if (
      !scanList(supplementalMessages, boundary.messageIndex - 1) ||
      !scanList(
        messages ?? [],
        (messages?.length ?? 0) - 1,
        sources.currentPromptMessageIndex,
      )
    ) {
      return { matchedIds, complete: false };
    }
    if (supplementalToolHistoryOmitted && remainingIds.size > 0) {
      complete = false;
    }
  } else {
    const historyMessages = messages ?? [];
    const boundedHistory = historyMessages[boundary.messageIndex];
    if (boundedHistory && !scanMessage(boundedHistory, boundary.partIndex)) {
      return { matchedIds, complete: false };
    }
    if (
      !scanList(
        historyMessages,
        boundary.messageIndex - 1,
        sources.currentPromptMessageIndex,
      )
    ) {
      return { matchedIds, complete: false };
    }
  }
  return { matchedIds, complete };
}

function boundaryToolResultPartsToOmit(
  messages: readonly AgentChatRuntimeMessage[] | undefined,
  supplementalMessages: readonly AgentChatRuntimeMessage[],
  sources: BoundedStructuredHistorySources,
  supplementalToolHistoryOmitted: boolean,
  limits: ResolvedStructuredHistoryLimits,
): Set<StructuredHistorySourcePart> {
  const partsToOmit = new Set<StructuredHistorySourcePart>();
  const truncatedToolHistory =
    sources.toolHistoryOmitted ||
    (supplementalToolHistoryOmitted &&
      sources.toolBoundary?.list === "supplemental");
  if (!truncatedToolHistory) return partsToOmit;

  const priorCallIds = new Set<string>();
  const unmatchedResults: Array<{
    part: Extract<StructuredHistorySourcePart, { type: "tool-result" }>;
    toolCallId: string;
  }> = [];
  for (const { message, parts } of sources.messages) {
    for (const part of parts) {
      if (part.type === "tool-call" && message.role === "assistant") {
        priorCallIds.add(part.toolCallId);
      } else if (
        part.type === "tool-result" &&
        !priorCallIds.has(part.toolCallId)
      ) {
        unmatchedResults.push({ part, toolCallId: part.toolCallId });
      }
    }
  }
  if (!unmatchedResults.length) return partsToOmit;

  const boundaryScan = precedingToolCallIds(
    messages,
    supplementalMessages,
    sources,
    new Set(unmatchedResults.map((result) => result.toolCallId)),
    supplementalToolHistoryOmitted,
    limits,
  );
  for (const result of unmatchedResults) {
    if (
      boundaryScan.matchedIds.has(result.toolCallId) ||
      !boundaryScan.complete
    ) {
      partsToOmit.add(result.part);
    }
  }
  return partsToOmit;
}

function assertUnambiguousKeyOnlyApprovedHistory(
  sources: readonly StructuredHistorySourceMessage[],
  approvedToolCalls: readonly string[],
  approvedToolCallAskIds: readonly string[],
): void {
  if (!approvedToolCalls.length || approvedToolCallAskIds.length > 0) return;
  const approvedKeys = new Set(approvedToolCalls);
  const callCountsByKey = new Map<
    string,
    { history: Map<string, number>; supplemental: Set<string> }
  >();
  for (const { message, parts, priority } of sources) {
    if (message.role !== "assistant") continue;
    for (const part of parts) {
      if (
        part.type !== "tool-call" ||
        !part.approval ||
        !approvedKeys.has(part.approval.approvalKey)
      ) {
        continue;
      }
      let calls = callCountsByKey.get(part.approval.approvalKey);
      if (!calls) {
        calls = { history: new Map(), supplemental: new Set() };
        callCountsByKey.set(part.approval.approvalKey, calls);
      }
      if (priority) {
        calls.supplemental.add(part.toolCallId);
      } else {
        calls.history.set(
          part.toolCallId,
          (calls.history.get(part.toolCallId) ?? 0) + 1,
        );
      }
    }
  }
  for (const calls of callCountsByKey.values()) {
    const historyCallCount = [...calls.history.values()].reduce(
      (count, occurrences) => count + occurrences,
      0,
    );
    const supplementalCallCount = [...calls.supplemental].filter(
      (toolCallId) => !calls.history.has(toolCallId),
    ).length;
    if (historyCallCount + supplementalCallCount > 1) {
      throw approvedToolHistoryError(
        "approved_tool_call_history_ambiguous",
        422,
      );
    }
  }
}

function nativeStructuredHistoryFromMessages(
  messages: readonly AgentChatRuntimeMessage[] | undefined,
  currentPrompt: string,
  currentAttachmentUrls: ReadonlySet<string>,
  supplementalMessages: readonly AgentChatRuntimeMessage[] = [],
  supplementalHistoryOmitted = false,
  supplementalToolHistoryOmitted = false,
  approvedToolCalls: readonly string[] = [],
  approvedToolCallAskIds: readonly string[] = [],
  limits: ResolvedStructuredHistoryLimits = DEFAULT_STRUCTURED_HISTORY_LIMITS,
): AgentChatStructuredMessage[] | undefined {
  const structuredHistory: AgentChatStructuredMessage[] = [];
  const historyMessages = nativeHistorySourceMessages(messages, currentPrompt);
  const approvedToolCallSet = new Set(approvedToolCalls);
  const approvedToolCallAskIdSet = new Set(approvedToolCallAskIds);
  const callCandidates: StructuredToolHistoryCandidate[] = [];
  const resultReferences: StructuredToolHistoryResultReference[] = [];
  const approvalAskIdByToolCallId = new Map<string, string>();
  const toolHistoryParts = new Set<StructuredToolHistoryPart>();
  const textHistoryParts = new Set<StructuredToolHistoryPart>();
  const textCandidates: StructuredTextHistoryCandidate[] = [];
  let toolHistoryPosition = 0;
  let hasToolHistory = false;
  const sources = boundedStructuredHistorySources(
    historyMessages,
    currentPrompt,
    supplementalMessages,
    currentAttachmentUrls,
    limits,
  );
  assertUnambiguousKeyOnlyApprovedHistory(
    sources.messages,
    approvedToolCalls,
    approvedToolCallAskIds,
  );
  const boundaryResultsToOmit = boundaryToolResultPartsToOmit(
    historyMessages,
    supplementalMessages,
    sources,
    supplementalToolHistoryOmitted,
    limits,
  );

  for (const { message, parts, priority, textPriority } of sources.messages) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    const role = message.role;
    let content: AgentChatStructuredMessage["content"] = [];
    let results: AgentChatStructuredMessage["content"] = [];
    let pendingTextParts: StructuredTextPart[] = [];
    const flushTextCandidate = () => {
      if (!pendingTextParts.length) return;
      textCandidates.push({
        position: toolHistoryPosition++,
        role,
        parts: pendingTextParts,
        priority: textPriority,
      });
      pendingTextParts = [];
    };
    const flushContent = () => {
      if (!content.length) return;
      structuredHistory.push({ role, content });
      content = [];
    };
    const flushResults = () => {
      if (!results.length) return;
      structuredHistory.push({ role: "user", content: results });
      results = [];
    };

    for (const part of parts) {
      if (part.type === "text") {
        if (
          jsonStringByteLengthWithinLimit(part.text, limits.maxAddedBytes) ===
            undefined ||
          part.text.trim()
        ) {
          flushResults();
          const textPart: StructuredTextPart = {
            type: "text",
            text: part.text,
          };
          content.push(textPart);
          textHistoryParts.add(textPart);
          pendingTextParts.push(textPart);
        }
      } else if (part.type === "image-reference" && message.role === "user") {
        flushTextCandidate();
        flushResults();
        content.push(part);
      } else if (part.type === "tool-call" && message.role === "assistant") {
        hasToolHistory = true;
        flushTextCandidate();
        flushResults();
        const candidateAssistantParts: StructuredToolHistoryPart[] = [];
        const addToolInputText = (text: string) => {
          const inputTextPart: StructuredTextPart = { type: "text", text };
          content.push(inputTextPart);
          candidateAssistantParts.push(inputTextPart);
          toolHistoryParts.add(inputTextPart);
        };
        const metadataTooLarge =
          exceedsToolHistoryValueLimit(part.toolCallId, limits) ||
          exceedsToolHistoryValueLimit(part.toolName, limits);
        if (metadataTooLarge) {
          addToolInputText(toolCallMetadataOmissionText(limits));
        } else {
          if (part.inputText) {
            if (exceedsToolHistoryValueLimit(part.inputText, limits)) {
              addToolInputText(toolInputSizeOmissionText(limits));
            } else if (part.inputText.trim()) {
              addToolInputText(part.inputText);
            }
          }
          const approvedReplay =
            part.approvedReplay === true ||
            (part.approval !== undefined &&
              approvedToolCallSet.has(part.approval.approvalKey) &&
              (approvedToolCallAskIdSet.size === 0 ||
                (part.approval.askId !== undefined &&
                  approvedToolCallAskIdSet.has(part.approval.askId))));
          if (approvedReplay && part.input === undefined) {
            throw approvedToolHistoryError(
              "approved_tool_call_input_unavailable",
              422,
            );
          }
          const input =
            part.input === undefined
              ? undefined
              : toolInputForStructuredHistory(
                  part.input,
                  approvedReplay ? limits.maxAddedBytes : limits.maxValueBytes,
                  limits,
                );
          if (input && "omissionText" in input) {
            addToolInputText(input.omissionText);
          }
          const callPart: StructuredToolCallPart = {
            type: "tool-call",
            id: part.toolCallId,
            name: part.toolName,
            ...(input && "input" in input ? { input: input.input } : {}),
            ...(part.approval?.askId
              ? { approvalAskId: part.approval.askId }
              : {}),
            // The ask ID selects this call server-side; its key repeats large inputs.
            ...(part.approval?.approvalKey && !part.approval.askId
              ? { approvalKey: part.approval.approvalKey }
              : {}),
          };
          if (part.approval?.askId) {
            approvalAskIdByToolCallId.set(part.toolCallId, part.approval.askId);
          } else {
            approvalAskIdByToolCallId.delete(part.toolCallId);
          }
          content.push(callPart);
          candidateAssistantParts.push(callPart);
          toolHistoryParts.add(callPart);
        }
        callCandidates.push({
          position: toolHistoryPosition++,
          toolCallId: part.toolCallId,
          assistantParts: candidateAssistantParts,
          resultParts: [],
          isToolCall: true,
          priority,
        });
      } else if (part.type === "tool-result") {
        hasToolHistory = true;
        flushTextCandidate();
        flushContent();
        if (boundaryResultsToOmit.has(part)) {
          flushResults();
          toolHistoryPosition++;
          continue;
        }
        const metadataTooLarge =
          exceedsToolHistoryValueLimit(part.toolCallId, limits) ||
          (part.toolName !== undefined &&
            exceedsToolHistoryValueLimit(part.toolName, limits));
        const resultPart: StructuredToolHistoryPart = metadataTooLarge
          ? { type: "text", text: toolResultMetadataOmissionText(limits) }
          : {
              type: "tool-result",
              toolCallId: part.toolCallId,
              ...(part.toolName ? { toolName: part.toolName } : {}),
              content: toolResultForStructuredHistory(
                part.result,
                part.resultText,
                limits,
              ),
              ...(part.isError ? { isError: true } : {}),
              ...(part.approvalPause === true ? { approvalPause: true } : {}),
              ...((part.approvalAskId ??
              approvalAskIdByToolCallId.get(part.toolCallId))
                ? {
                    approvalAskId:
                      part.approvalAskId ??
                      approvalAskIdByToolCallId.get(part.toolCallId),
                  }
                : {}),
            };
        results.push(resultPart);
        toolHistoryParts.add(resultPart);
        resultReferences.push({
          position: toolHistoryPosition++,
          toolCallId: part.toolCallId,
          part: resultPart,
          priority,
        });
      }
    }
    flushTextCandidate();
    flushContent();
    flushResults();
  }

  if (
    !hasToolHistory &&
    supplementalMessages.length === 0 &&
    !sources.omitted &&
    !sources.hasAttachmentHistory &&
    !supplementalHistoryOmitted &&
    !supplementalToolHistoryOmitted
  ) {
    assertApprovedToolHistory([], approvedToolCallAskIds, 422);
    return undefined;
  }
  assertApprovedToolHistory(structuredHistory, approvedToolCallAskIds, 422);
  const boundedHistory = boundStructuredToolHistory(
    structuredHistory,
    callCandidates,
    resultReferences,
    textCandidates,
    toolHistoryParts,
    textHistoryParts,
    sources.omitted ||
      supplementalHistoryOmitted ||
      supplementalToolHistoryOmitted,
    limits,
  );
  assertApprovedToolHistory(boundedHistory, approvedToolCallAskIds, 413);
  return boundedHistory;
}

type AgentNativeMessageContentState =
  | (Extract<ContentPart, { type: "text" }> & { id?: string })
  | (Extract<ContentPart, { type: "reasoning" }> & {
      id?: string;
      signature?: string;
    })
  | Extract<ContentPart, { type: "tool-call" }>;

interface AgentNativeMessageProjectionState {
  messageId: string;
  message: {
    content: AgentNativeMessageContentState[];
    started: boolean;
    approvalPending: boolean;
    pendingApprovalToolCallId?: string | undefined;
    connectionPending: boolean;
    omitFromPersistedHistory?: boolean;
    /** Delegated calls that streamed an activity row, which reports their end. */
    activityParticipants?: Set<string>;
    /** Text each delegated call has streamed and not yet sent. */
    agentCallText?: Map<string, HeldAgentCallText>;
    /** The task each delegated call named, so a progress event keeps it. */
    agentCallTasks?: Map<string, string>;
    /** Background tasks by id, so a progress event keeps the task's name. */
    backgroundTasks?: Map<string, AgentChatRuntimeTask>;
    /** Ids given to tool input that streamed without one, by tool name. */
    pendingToolInputIds?: Map<string, string>;
  };
}

interface BoundedPendingApprovalRuntimeMessages {
  messages: AgentChatRuntimeMessage[];
  omitted: boolean;
  toolHistoryOmitted: boolean;
}

function isPendingApprovedToolCall(
  part: Extract<ContentPart, { type: "tool-call" }>,
  approvedToolCallSet: ReadonlySet<string>,
  approvedToolCallAskIdSet: ReadonlySet<string>,
): boolean {
  return (
    part.approval !== undefined &&
    approvedToolCallSet.has(part.approval.approvalKey) &&
    (approvedToolCallAskIdSet.size === 0 ||
      (part.approval.askId !== undefined &&
        approvedToolCallAskIdSet.has(part.approval.askId))) &&
    (part.result === undefined || part.approvalPause === true)
  );
}

function pendingApprovalRuntimeMessages(
  state: AgentNativeMessageProjectionState,
  approvedToolCalls: readonly string[],
  approvedToolCallAskIds: readonly string[],
  limits: ResolvedStructuredHistoryLimits = DEFAULT_STRUCTURED_HISTORY_LIMITS,
): BoundedPendingApprovalRuntimeMessages {
  const messagesReversed: Omit<AgentChatRuntimeMessage, "id">[] = [];
  const approvedToolCallSet = new Set(approvedToolCalls);
  const approvedToolCallAskIdSet = new Set(approvedToolCallAskIds);
  const approvedCallCount = state.message.content.filter(
    (part) =>
      part.type === "tool-call" &&
      isPendingApprovedToolCall(
        part,
        approvedToolCallSet,
        approvedToolCallAskIdSet,
      ),
  ).length;
  const reservedApprovalCallCount = Math.min(
    approvedCallCount,
    limits.maxToolCalls,
  );
  const unapprovedToolPartLimit =
    limits.toolSourceParts - reservedApprovalCallCount * 2;
  let selectedToolPartCount = 0;
  let selectedApprovalCallCount = 0;
  let selectedTextPartCount = 0;
  let scannedPartCount = 0;
  let omitted = false;
  let toolHistoryOmitted = false;
  for (let index = state.message.content.length - 1; index >= 0; index--) {
    if (scannedPartCount >= limits.sourceScanSteps) {
      omitted = true;
      toolHistoryOmitted = true;
      break;
    }
    scannedPartCount++;
    const part = state.message.content[index]!;
    if (part.type === "text") {
      if (selectedTextPartCount >= limits.textSourceParts) {
        omitted = true;
        continue;
      }
      selectedTextPartCount++;
      messagesReversed.push({
        role: "assistant",
        content: [{ type: "text", text: part.text }],
      });
      continue;
    }
    if (part.type !== "tool-call") continue;
    const awaitingApproval =
      part.toolCallId === state.message.pendingApprovalToolCallId;
    const isApprovedPendingCall = isPendingApprovedToolCall(
      part,
      approvedToolCallSet,
      approvedToolCallAskIdSet,
    );
    if (
      part.result === undefined &&
      !isApprovedPendingCall &&
      !awaitingApproval
    ) {
      continue;
    }
    if (isApprovedPendingCall) {
      if (selectedApprovalCallCount >= limits.maxToolCalls) {
        omitted = true;
        toolHistoryOmitted = true;
        continue;
      }
      selectedApprovalCallCount++;
    } else {
      if (selectedToolPartCount + 2 > unapprovedToolPartLimit) {
        omitted = true;
        toolHistoryOmitted = true;
        continue;
      }
      selectedToolPartCount += 2;
    }
    messagesReversed.push({
      role: "user",
      content: [
        {
          type: "tool-result",
          toolCallId: part.toolCallId,
          ...(part.omitFromPersistedHistory === true ||
          state.message.omitFromPersistedHistory === true
            ? { omitFromPersistedHistory: true }
            : {}),
          ...(part.approval?.askId
            ? { approvalAskId: part.approval.askId }
            : {}),
          result:
            awaitingApproval || (isApprovedPendingCall && !part.result?.trim())
              ? "Awaiting human approval. This action did NOT execute."
              : part.result,
          ...(part.isError ? { isError: true } : {}),
          ...(isApprovedPendingCall ? { approvalPause: true } : {}),
        },
      ],
    });
    messagesReversed.push({
      role: "assistant",
      content: [
        {
          type: "tool-call",
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          input: part.args,
          approval: part.approval,
          ...(part.omitFromPersistedHistory === true ||
          state.message.omitFromPersistedHistory === true
            ? { omitFromPersistedHistory: true }
            : {}),
          ...(isApprovedPendingCall ? { approvedReplay: true } : {}),
        },
      ],
    });
  }
  const messages = messagesReversed.reverse().map((message, index) => ({
    id: `${state.messageId}-pending-${index}`,
    ...message,
  }));
  return { messages, omitted, toolHistoryOmitted };
}

function definedMetadata(
  values: AgentChatRuntimeMetadata,
): AgentChatRuntimeMetadata | undefined {
  const entries = Object.entries(values).filter(
    ([, value]) => value !== undefined,
  );
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

// The task reducer replaces a task whole, so progress and completion carry
// forward the identity the task was started with.
function backgroundTask(
  ev: SSEEvent,
  id: string,
  previous: AgentChatRuntimeTask | undefined,
): AgentChatRuntimeTask {
  if (ev.type === "agent_task") {
    return {
      id,
      title: ev.name || ev.description || "Agent task",
      kind: "sub-agent",
      status: agentNativeTaskStatus(ev.status),
      ...(ev.threadId ? { threadId: ev.threadId } : {}),
      ...(ev.name && ev.description ? { detail: ev.description } : {}),
    };
  }
  if (ev.type === "agent_task_update") {
    return {
      ...previous,
      id,
      title: previous?.title ?? ev.currentStep ?? "Agent task",
      kind: "sub-agent",
      status: "running",
      ...(ev.currentStep ? { detail: ev.currentStep } : {}),
      ...(ev.preview ? { summary: ev.preview } : {}),
    };
  }
  return {
    ...previous,
    id,
    title: previous?.title ?? "Agent task",
    kind: "sub-agent",
    status: "completed",
    ...(ev.summary ? { summary: ev.summary } : {}),
  };
}

const AGENT_CALL_MESSAGE_PREVIEW_CHARS = 600;

interface HeldAgentCallText {
  agent: string;
  text: string;
  /** Messages already written for this call; each gets its own id. */
  sent: number;
}

function takeAgentCallMessage(
  participantId: string,
  held: HeldAgentCallText,
  base: Pick<AgentChatRuntimeEventBase, "sessionId" | "turnId" | "metadata">,
): AgentChatRuntimeKnownEvent | undefined {
  if (!held.text) return undefined;
  // The row shows two lines, so the message keeps a bounded preview.
  const detail =
    held.text.length > AGENT_CALL_MESSAGE_PREVIEW_CHARS
      ? `${held.text.slice(0, AGENT_CALL_MESSAGE_PREVIEW_CHARS)}…`
      : held.text;
  const id = `${participantId}:message:${held.sent}`;
  held.text = "";
  held.sent += 1;
  return {
    type: "interaction",
    ...base,
    interaction: {
      id,
      kind: "messaged",
      participantId,
      detail,
      scope: "external",
      source: agentNativeAgentReference(held.agent),
    },
  };
}

function agentNativeParticipantId(event: SSEEvent): string {
  return event.agentCallId ?? event.taskId ?? `agent:${event.agent ?? "agent"}`;
}

function agentNativeAgentReference(
  agent: string,
): AgentChatRuntimeObjectReference {
  return { id: agent, kind: "agent", label: agent };
}

export { AGENT_CALL_APPROVAL_WIDGET_KIND };

/** The approval page to open, and the paused task to continue once approved. */
export interface AgentCallApprovalWidgetData extends A2APeerApproval {
  agent: string;
  taskId: string;
  /**
   * The latest call that found this approval still waiting. A call that pauses
   * on another approval writes that approval's card, so this one keeps its call.
   */
  callId: string;
}

function agentCallApproval(
  ev: SSEEvent,
  agent: string,
  callId: string,
): AgentCallApprovalWidgetData | undefined {
  const approval = ev.approval;
  const taskId = typeof ev.taskId === "string" ? ev.taskId.trim() : "";
  if (ev.status !== "pending" || !approval || !taskId) return undefined;
  const { id, tool, url } = approval;
  if (!id || !tool || !url) return undefined;
  try {
    const { protocol } = new URL(url);
    if (protocol !== "https:" && protocol !== "http:") return undefined;
  } catch {
    // coercion-ok: the card needs an absolute page link; the reply text remains.
    return undefined;
  }
  return { agent, id, tool, url, taskId, callId };
}

// The renderer swaps this label for its localized working label. An app name or
// a raw A2A state in an activity label prints beside the participant chip that
// already names the app.
const AGENT_CALL_ACTIVITY_LABEL = "processing";

const AGENT_CALL_FAILURE_REASON_PREFIX = "agentChat.agent.failureReason.";

const AGENT_CALL_FAILURE_REASON_FALLBACK = "failed";

// Terminal codes are protocol vocabulary and arrive from remote peers, so this
// is a Map: a plain object would answer `constructor` with a function. A code
// missing here, or no code at all, resolves to the generic reason. Setup is
// claimed only by credential codes: `permanent_precondition` (and the
// `a2a_child_` and `a2a_target_blocked_this_turn` codes derived from it) also
// stops attachment, SSRF, plan-mode, and unverified-user failures that no setup
// step fixes, so those stay on the generic reason.
const AGENT_CALL_FAILURE_REASONS = new Map<string, string>([
  ["credential_missing", "setup"],
  ["missing_credentials", "setup"],
  ["invalid_auth", "setup"],
  ["a2a_auth_rejected", "auth"],
  ["credential_rejected", "auth"],
  ["token_request_failed", "auth"],
  ["http_401", "auth"],
  ["http_403", "auth"],
  ["invalid_api_key", "auth"],
  ["authentication_error", "auth"],
  ["unauthorized", "auth"],
  ["timeout_without_task", "timeout"],
  ["run_budget_exhausted", "budget"],
  ["empty_agent_response", "response"],
  ["a2a_response_too_large", "response"],
]);

// Every key `failureReasonKey` metadata can carry, so hosts can prove their
// catalogs cover it.
export const AGENT_CALL_FAILURE_REASON_KEYS: readonly string[] = [
  ...new Set([
    AGENT_CALL_FAILURE_REASON_FALLBACK,
    ...AGENT_CALL_FAILURE_REASONS.values(),
  ]),
].map((reason) => `${AGENT_CALL_FAILURE_REASON_PREFIX}${reason}`);

function agentCallFailureReasonKey(terminalCode: string | undefined): string {
  return `${AGENT_CALL_FAILURE_REASON_PREFIX}${
    (terminalCode && AGENT_CALL_FAILURE_REASONS.get(terminalCode)) ||
    AGENT_CALL_FAILURE_REASON_FALLBACK
  }`;
}

function agentNativeParticipantStatus(
  status: string | undefined,
): AgentChatRuntimeParticipantStatus {
  switch (status) {
    case "start":
      return "working";
    case "pending":
      return "waiting";
    case "done":
      return "completed";
    case "error":
      return "failed";
    default:
      return "idle";
  }
}

function agentNativeTaskStatus(
  status: string | undefined,
): AgentChatRuntimeWorkStatus {
  switch (status) {
    case "running":
    case "start":
      return "running";
    case "pending":
      return "awaiting-input";
    case "completed":
    case "done":
      return "completed";
    case "errored":
    case "error":
      return "failed";
    default:
      return "pending";
  }
}

function agentNativeTaskOperation(
  status: AgentChatRuntimeWorkStatus,
): AgentChatRuntimeTaskEvent["operation"] {
  if (status === "completed" || status === "failed" || status === "cancelled") {
    return "complete";
  }
  return status === "running" ? "create" : "update";
}

function agentNativeStructuredMeta(
  event: SSEEvent,
): AgentChatRuntimeMetadata | undefined {
  const raw = event as SSEEvent & {
    metadata?: unknown;
    structuredMeta?: unknown;
  };
  return (
    asRecord(raw.structuredMeta) ??
    asRecord(asRecord(raw.metadata)?.structuredMeta) ??
    undefined
  );
}

function agentNativeToolResultText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === undefined) return "";
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return String(value);
  }
}

function agentNativeActivityStatus(
  snapshot: NonNullable<SSEEvent["snapshot"]>,
): AgentChatRuntimeActivity["status"] {
  if (snapshot.activePhase === "complete") return "completed";
  if (snapshot.activePhase === "error") return "failed";
  return "running";
}

function steeredUserMessageEvent(raw: unknown):
  | {
      seq?: number;
      continuationMessageId: string;
      message: { id: string; text: string; createdAt?: string };
      attachments: AgentChatRuntimeFilePart[];
    }
  | undefined {
  const event = asRecord(raw);
  if (event?.type !== "user_message") return undefined;
  const message = asRecord(event.message);
  if (
    typeof event.continuationMessageId !== "string" ||
    !event.continuationMessageId ||
    typeof message?.id !== "string" ||
    !message.id ||
    typeof message.text !== "string"
  ) {
    throw new TypeError(
      "Agent chat user_message event requires a message and a continuation id.",
    );
  }
  const attachments = Array.isArray(message.attachments)
    ? message.attachments.flatMap((value): AgentChatRuntimeFilePart[] => {
        const attachment = asRecord(value);
        if (typeof attachment?.url !== "string") return [];
        const mediaType =
          typeof attachment.mediaType === "string"
            ? attachment.mediaType
            : typeof attachment.contentType === "string"
              ? attachment.contentType
              : undefined;
        return [
          {
            type: "file",
            url: attachment.url,
            ...(mediaType ? { mediaType } : {}),
            ...(typeof attachment.name === "string"
              ? { filename: attachment.name }
              : {}),
          },
        ];
      })
    : [];
  return {
    ...(typeof event.seq === "number" ? { seq: event.seq } : {}),
    continuationMessageId: event.continuationMessageId,
    message: {
      id: message.id,
      text: message.text,
      ...(typeof message.createdAt === "string"
        ? { createdAt: message.createdAt }
        : {}),
    },
    attachments,
  };
}

function pendingToolInputId(
  message: { pendingToolInputIds?: Map<string, string> },
  tool: string,
): string {
  const pending = (message.pendingToolInputIds ??= new Map<string, string>());
  const id = pending.get(tool) ?? createRuntimeId("tool");
  pending.set(tool, id);
  return id;
}

function mapAgentNativeEvent(
  raw: unknown,
  input: {
    sessionId: AgentChatRuntimeSessionId;
    turnId?: AgentChatRuntimeTurnId;
    messageId: string;
    message: {
      content: AgentNativeMessageContentState[];
      started: boolean;
      approvalPending: boolean;
      pendingApprovalToolCallId?: string | undefined;
      connectionPending: boolean;
      omitFromPersistedHistory?: boolean;
      activityParticipants?: Set<string>;
      agentCallText?: Map<string, HeldAgentCallText>;
      agentCallTasks?: Map<string, string>;
      backgroundTasks?: Map<string, AgentChatRuntimeTask>;
      pendingToolInputIds?: Map<string, string>;
    };
  },
): AgentChatRuntimeKnownEvent[] {
  if (!raw || typeof raw !== "object") return [];
  const ev = raw as SSEEvent;
  const base: Pick<
    AgentChatRuntimeEventBase,
    "sessionId" | "turnId" | "metadata"
  > = {
    sessionId: input.sessionId,
    turnId: input.turnId,
    ...(ev.seq !== undefined || input.message.omitFromPersistedHistory
      ? {
          metadata: {
            ...(ev.seq !== undefined ? { seq: ev.seq } : {}),
            ...(input.message.omitFromPersistedHistory
              ? { omitFromPersistedHistory: true }
              : {}),
          },
        }
      : {}),
  };
  if (ev.type === "auto_continue") {
    return [{ type: "continuation", ...base }];
  }
  // Skipping this leaves the saved reply as a suffix of the live one, and
  // reload renders it as a second reply.
  if (ev.type === "clear") {
    clearAssistantDraftContent(input.message.content, ev.allText === true);
    if (!input.message.started) return [];
    const content: AgentChatRuntimeKnownContentPart[] = input.message.content
      .filter(
        (
          part,
        ): part is Exclude<
          AgentNativeMessageContentState,
          { type: "tool-call" }
        > => part.type === "text" || part.type === "reasoning",
      )
      .map((part) => ({ ...part }));
    // Text the retry writes after a kept tool call is a new paragraph. The
    // replacement carries no tool calls, so an empty part marks that break.
    if (input.message.content.at(-1)?.type === "tool-call") {
      content.push({ type: "text", text: "" });
    }
    return [
      {
        type: "message-replace",
        ...base,
        message: { id: input.messageId, role: "assistant", content },
      },
    ];
  }
  if (ev.type === "text" || ev.type === "thinking" || ev.type === "reasoning") {
    const text = ev.text ?? "";
    const type = ev.type === "text" ? "text" : "reasoning";
    const omitFromPersistedHistory = shouldOmitChatEventFromHistory(
      ev,
      input.message.omitFromPersistedHistory === true,
    );
    const extended = ev as SSEEvent & {
      partId?: string;
      signature?: string;
    };
    const partId = extended.partId;
    const events: AgentChatRuntimeKnownEvent[] = [];
    if (!input.message.started) {
      input.message.started = true;
      events.push({
        type: "message-start",
        ...base,
        message: {
          id: input.messageId,
          role: "assistant",
          content: [],
        },
      });
    }
    const content = input.message.content;
    const last = content.at(-1);
    let part = last?.type === type && !last.id ? last : undefined;
    if (partId) {
      part = undefined;
      for (let index = content.length - 1; index >= 0; index--) {
        const candidate = content.at(index);
        if (
          candidate?.type === type &&
          "id" in candidate &&
          candidate.id === partId
        ) {
          part = candidate as NonNullable<typeof part>;
          break;
        }
      }
    }
    if (
      !part ||
      (part.omitFromPersistedHistory === true) !== omitFromPersistedHistory
    ) {
      const nextPart: NonNullable<typeof part> = {
        type,
        text: "",
        ...(omitFromPersistedHistory ? { omitFromPersistedHistory: true } : {}),
        ...(partId ? { id: partId } : {}),
      };
      content.push(nextPart);
      part = nextPart;
    }
    part.text += text;
    if (part.type === "reasoning" && extended.signature) {
      part.signature = extended.signature;
    }
    events.push({
      type: "message-delta",
      ...base,
      messageId: input.messageId,
      delta:
        type === "reasoning"
          ? {
              type: "reasoning",
              text,
              partId,
              signature: extended.signature,
            }
          : { type: "text", text, partId },
    });
    return events;
  }
  if (ev.type === "activity") {
    const activityId = ev.id ?? `activity:${ev.tool ?? ev.label ?? "agent"}`;
    const metadata = definedMetadata({
      ...base.metadata,
      tool: ev.tool,
      progressBytes: ev.progressBytes,
    });
    const compatibilityMetadata = definedMetadata({
      ...metadata,
      compatibilityMirror: "activity",
    });
    return [
      {
        type: "status",
        ...base,
        message: ev.label ?? ev.tool ?? "Working",
        metadata: compatibilityMetadata,
      },
      {
        type: "activity",
        ...base,
        operation: "update",
        activity: {
          id: activityId,
          kind: ev.tool ? "tool" : "status",
          label: ev.label ?? ev.tool ?? "Working",
          status: "running",
          scope: "thread",
          metadata,
        },
      },
    ];
  }
  if (ev.type === "suggestions") {
    return [
      {
        type: "suggestions",
        ...base,
        suggestions: Array.isArray(ev.suggestions) ? ev.suggestions : [],
      },
    ];
  }
  if (ev.type === "tool_input_delta") {
    // Arguments stream long before the tool runs; generation previews render
    // them as they arrive, so dropping these leaves a preview with nothing.
    if (!ev.text) return [];
    // An engine may stream input without a call id. Give that call one id
    // for all its deltas and the tool_start that follows, so the preview and
    // the finished tool are the same call.
    const toolCallId =
      ev.id || pendingToolInputId(input.message, ev.tool ?? "");
    return [
      {
        type: "tool-delta",
        ...base,
        toolCallId,
        ...(ev.tool ? { toolName: ev.tool } : {}),
        inputTextDelta: ev.text,
      },
    ];
  }
  if (ev.type === "tool_start") {
    const pendingInputIds = input.message.pendingToolInputIds;
    const pendingInputId =
      pendingInputIds?.get(ev.tool ?? "") ?? pendingInputIds?.get("");
    pendingInputIds?.delete(ev.tool ?? "");
    pendingInputIds?.delete("");
    const toolCallId = ev.id ?? pendingInputId ?? createRuntimeId("tool");
    const toolName = ev.tool ?? "unknown";
    const structuredMeta = agentNativeStructuredMeta(ev);
    const toolCall = input.message.content.find(
      (part) =>
        part.type === "tool-call" &&
        (ev.id
          ? part.toolCallId === ev.id
          : part.result === undefined && part.toolName === toolName),
    );
    if (toolCall?.type === "tool-call") {
      if (toolCall.result !== undefined && toolCall.approvalPause === true) {
        toolCall.approvalResumeCandidate = true;
      } else {
        delete toolCall.approvalResumeCandidate;
      }
      toolCall.args = ev.input ?? {};
      toolCall.argsText = JSON.stringify(toolCall.args);
      if (input.message.omitFromPersistedHistory) {
        toolCall.omitFromPersistedHistory = true;
      }
      if (structuredMeta) toolCall.structuredMeta = structuredMeta;
      delete toolCall.approvalPauseCandidate;
    } else {
      input.message.content.push({
        type: "tool-call",
        toolCallId,
        toolName,
        argsText: JSON.stringify(ev.input ?? {}),
        args: ev.input ?? {},
        ...(input.message.omitFromPersistedHistory
          ? { omitFromPersistedHistory: true }
          : {}),
        ...(structuredMeta ? { structuredMeta } : {}),
      });
    }
    const metadata = definedMetadata({ ...base.metadata, ...structuredMeta });
    return [
      {
        type: "tool-start",
        ...base,
        toolCall: {
          id: toolCallId,
          name: toolName,
          input: ev.input,
          inputText: ev.input ? JSON.stringify(ev.input) : undefined,
          ...(metadata ? { metadata } : {}),
        },
      },
    ];
  }
  if (ev.type === "tool_done") {
    const toolName = ev.tool ?? "unknown";
    let storedToolCall:
      | Extract<AgentNativeMessageContentState, { type: "tool-call" }>
      | undefined;
    for (let index = input.message.content.length - 1; index >= 0; index -= 1) {
      const part = input.message.content[index];
      if (
        part?.type === "tool-call" &&
        (ev.id
          ? part.toolCallId === ev.id
          : part.result === undefined && part.toolName === toolName)
      ) {
        storedToolCall = part;
        break;
      }
    }
    const toolCallId =
      ev.id ??
      (storedToolCall?.type === "tool-call" ? storedToolCall.toolCallId : "");
    const structuredMeta = definedMetadata({
      ...agentNativeStructuredMeta(ev),
      ...(ev.notExecuted ? { notExecuted: true } : {}),
    });
    if (storedToolCall?.type === "tool-call") {
      if (input.message.omitFromPersistedHistory) {
        storedToolCall.omitFromPersistedHistory = true;
      }
      const resultText = agentNativeToolResultText(ev.result);
      storedToolCall.result = resultText;
      const legacyApprovalPause =
        ev.approvalPause === undefined &&
        storedToolCall.approvalPauseCandidate === true;
      if (ev.approvalPause === true || legacyApprovalPause) {
        storedToolCall.approvalPause = true;
      } else {
        delete storedToolCall.approvalPause;
        delete storedToolCall.approval;
      }
      delete storedToolCall.approvalPauseCandidate;
      delete storedToolCall.approvalResumeCandidate;
      storedToolCall.isError = ev.isError === true || Boolean(ev.error);
      if (ev.errorCode === UNKNOWN_TOOL_ERROR_CODE) {
        storedToolCall.errorCode = ev.errorCode;
      }
      storedToolCall.completedSideEffect = ev.completedSideEffect === true;
      if (ev.mcpApp) storedToolCall.mcpApp = ev.mcpApp;
      if (ev.chatUI) storedToolCall.chatUI = ev.chatUI;
      if (structuredMeta) storedToolCall.structuredMeta = structuredMeta;
    }
    // The approval gate emits a placeholder tool_done before execution.
    if (
      input.message.pendingApprovalToolCallId === toolCallId &&
      !input.message.approvalPending &&
      storedToolCall?.type === "tool-call" &&
      storedToolCall.result !== undefined &&
      storedToolCall.approvalPause !== true
    ) {
      input.message.pendingApprovalToolCallId = undefined;
    }
    const metadata = definedMetadata({ ...base.metadata, ...structuredMeta });
    const events: AgentChatRuntimeKnownEvent[] = [
      {
        type: "tool-done",
        ...base,
        ...(metadata ? { metadata } : {}),
        toolCallId,
        toolName,
        status: ev.notExecuted
          ? "cancelled"
          : ev.isError || ev.error
            ? "failed"
            : "completed",
        result: ev.chatUIResult !== undefined ? ev.chatUIResult : ev.result,
        resultText: ev.result,
        error: ev.error,
        completedSideEffect: ev.completedSideEffect === true,
        approvalPause: storedToolCall?.approvalPause === true,
        approvalAskId: storedToolCall?.approval?.askId,
        mcpApp: ev.mcpApp,
        chatUI: ev.chatUI,
      },
    ];
    if (ev.chatUI) {
      events.push({
        type: "widget",
        ...base,
        operation: "create",
        widget: {
          id: `${toolCallId || ev.tool || "tool"}:chat-ui`,
          kind: ev.chatUI.renderer,
          title: ev.chatUI.title,
          state: ev.isError || ev.error ? "error" : "ready",
          data: {
            toolCallId,
            toolName: ev.tool ?? "unknown",
          },
          object: toolCallId
            ? { id: toolCallId, kind: "tool-call", label: ev.tool ?? "unknown" }
            : undefined,
          metadata: definedMetadata({ description: ev.chatUI.description }),
        },
      });
    }
    if (ev.mcpApp) {
      events.push({
        type: "widget",
        ...base,
        operation: "create",
        widget: {
          id: `${toolCallId || ev.tool || "tool"}:mcp-app`,
          kind: "mcp-app",
          title: ev.mcpApp.tool?.title ?? ev.mcpApp.toolName,
          state: ev.isError || ev.error ? "error" : "ready",
          data: {
            toolCallId,
            serverId: ev.mcpApp.serverId,
            toolName: ev.mcpApp.toolName,
            resourceUri: ev.mcpApp.resourceUri,
          },
          object: {
            id: ev.mcpApp.resourceUri,
            kind: "mcp-resource",
            label: ev.mcpApp.resourceUri,
            uri: ev.mcpApp.resourceUri,
          },
          metadata: {
            serverId: ev.mcpApp.serverId,
            toolName: ev.mcpApp.toolName,
          },
        },
      });
    }
    return events;
  }
  if (ev.type === "approval_required") {
    input.message.approvalPending = true;
    const approvalKey = ev.approvalKey;
    let approvalToolCallId = ev.toolCallId ?? ev.id;
    if (typeof approvalKey === "string" && approvalKey.length > 0) {
      const approvalToolCallIndex = findApprovalToolCallIndex(
        input.message.content,
        ev.tool ?? "unknown",
        approvalToolCallId,
        ev.input,
      );
      const part = input.message.content[approvalToolCallIndex];
      if (part?.type === "tool-call") {
        approvalToolCallId ??= part.toolCallId;
        part.approval = {
          approvalKey,
          ...(ev.label ? { label: ev.label } : {}),
          ...(ev.askId ? { askId: ev.askId } : {}),
          ...(ev.offerSkillRead === true
            ? { offerSkillRead: true as const }
            : {}),
          ...(ev.allowPersistentApproval === false
            ? { allowPersistentApproval: false }
            : {}),
        };
        part.approvalPauseCandidate = true;
        delete part.approvalResumeCandidate;
      }
    }
    input.message.pendingApprovalToolCallId = approvalToolCallId;
    return [
      {
        type: "approval-request",
        ...base,
        approvalId:
          ev.askId ?? ev.approvalKey ?? ev.id ?? createRuntimeId("approval"),
        // `approval_required` carries the model-side call id as `toolCallId`,
        // not `id`. When older frames omit both ids, use the unique input match.
        toolCallId: approvalToolCallId,
        toolName: ev.tool,
        message: ev.label ?? "Approve this tool call?",
        ...(ev.label ? { actionQuestion: true as const } : {}),
        input: ev.input,
        ...(ev.offerSkillRead === true
          ? { offerSkillRead: true as const }
          : {}),
        ...(ev.allowPersistentApproval === false
          ? { allowPersistentApproval: false }
          : {}),
        ...(ev.askId ? { askId: ev.askId } : {}),
      },
    ];
  }
  if (ev.type === "connection_required" && ev.provider) {
    input.message.connectionPending = true;
    return [
      {
        type: "connection-request",
        ...base,
        requestId: ev.requestId ?? ev.id ?? createRuntimeId("connection"),
        provider: ev.provider,
        reason: ev.connectionReason ?? "connect",
        appId: ev.appId,
        detail: ev.detail,
        source: ev.source
          ? { ...ev.source, kind: ev.source.kind ?? "connection" }
          : ev.agent
            ? { id: ev.agent, kind: "agent", label: ev.agent }
            : undefined,
      },
    ];
  }
  if (ev.type === "agent_call") {
    const agent = ev.agent ?? "agent";
    const participantId = agentNativeParticipantId(ev);
    if (ev.taskId) {
      (input.message.agentCallTasks ??= new Map()).set(
        participantId,
        ev.taskId,
      );
    }
    const participantStatus = agentNativeParticipantStatus(ev.status);
    const taskStatus = agentNativeTaskStatus(ev.status);
    const participant: AgentChatRuntimeParticipant = {
      id: participantId,
      name: agent,
      kind: "delegated-agent",
      status: participantStatus,
      activeTaskId: ev.taskId,
      origin: agentNativeAgentReference(agent),
      metadata: definedMetadata({
        durationMs: ev.durationMs,
        terminalCode: ev.terminalCode,
      }),
    };
    const interactionKind =
      ev.status === "start"
        ? "delegated"
        : ev.status === "pending"
          ? "paused"
          : ev.status === "done"
            ? "completed"
            : "failed";
    // A call that streamed an activity row already shows "Finished" there;
    // a second "finished" row would repeat it.
    const reportedByActivity =
      interactionKind === "completed" &&
      input.message.activityParticipants?.has(participantId) === true;
    const events: AgentChatRuntimeKnownEvent[] = [
      {
        type: "participant",
        ...base,
        operation: ev.status === "start" ? "register" : "update",
        participant,
      },
    ];
    const held = input.message.agentCallText?.get(participantId);
    const message =
      ev.status === "start" || !held
        ? undefined
        : takeAgentCallMessage(participantId, held, base);
    if (message) events.push(message);
    if (!reportedByActivity) {
      events.push({
        type: "interaction",
        ...base,
        interaction: {
          id: `${participantId}:${interactionKind}:${ev.seq ?? "current"}`,
          kind: interactionKind,
          participantId,
          scope: "external",
          source: agentNativeAgentReference(agent),
          metadata: definedMetadata({
            durationMs: ev.durationMs,
            failureReasonKey:
              interactionKind === "failed"
                ? agentCallFailureReasonKey(ev.terminalCode)
                : undefined,
          }),
        },
      });
    }
    if (ev.taskId) {
      events.push({
        type: "task",
        ...base,
        operation: agentNativeTaskOperation(taskStatus),
        task: {
          id: ev.taskId,
          title: agent,
          kind: "delegated-agent",
          status: taskStatus,
          assignedParticipantId: participantId,
          source: agentNativeAgentReference(agent),
          metadata: definedMetadata({
            durationMs: ev.durationMs,
            terminalCode: ev.terminalCode,
          }),
        },
      });
    }
    // A peer waiting on the person's approval in that app shows a card that
    // opens its approval page and then continues the same task. The card is
    // keyed by the approval, not the call: a later call that finds the same
    // approval still pending updates that card instead of adding a second.
    const approval = agentCallApproval(ev, agent, participantId);
    if (approval) {
      events.push({
        type: "widget",
        ...base,
        operation: "create",
        widget: {
          id: `${agent}:approval:${approval.id}`,
          kind: AGENT_CALL_APPROVAL_WIDGET_KIND,
          state: "ready",
          data: approval,
        },
      });
    }
    return events;
  }
  if (ev.type === "agent_call_progress") {
    const agent = ev.agent ?? "agent";
    const participantId = agentNativeParticipantId(ev);
    // An update replaces the participant, so it repeats the call's task; an
    // approval card goes by it to tell its own task is being resumed.
    const activeTaskId = input.message.agentCallTasks?.get(participantId);
    return [
      {
        type: "participant",
        ...base,
        operation: "update",
        participant: {
          id: participantId,
          name: agent,
          kind: "delegated-agent",
          status: "working",
          ...(activeTaskId ? { activeTaskId } : {}),
          origin: agentNativeAgentReference(agent),
        },
      },
      {
        type: "activity",
        ...base,
        operation: "update",
        activity: {
          id: `${participantId}:progress`,
          kind: "agent",
          label: AGENT_CALL_ACTIVITY_LABEL,
          detail: ev.detail,
          status: "running",
          participantId,
          scope: "external",
          source: agentNativeAgentReference(agent),
          data: definedMetadata({
            state: ev.state,
            elapsedSeconds: ev.elapsedSeconds,
          }),
        },
      },
    ];
  }
  if (ev.type === "agent_call_text") {
    // Interactions are append-only history, so streamed pieces are held and
    // written once, when the call ends or pauses or the reply closes.
    const participantId = agentNativeParticipantId(ev);
    const texts = (input.message.agentCallText ??= new Map());
    const held = texts.get(participantId) ?? {
      agent: ev.agent ?? "agent",
      text: "",
      sent: 0,
    };
    held.text = (held.text + (ev.text ?? "")).slice(
      0,
      AGENT_CALL_MESSAGE_PREVIEW_CHARS + 1,
    );
    texts.set(participantId, held);
    return [];
  }
  if (ev.type === "agent_call_activity" && ev.snapshot) {
    const agent = ev.agent ?? "agent";
    const participantId = agentNativeParticipantId(ev);
    (input.message.activityParticipants ??= new Set()).add(participantId);
    const status = agentNativeActivityStatus(ev.snapshot);
    return [
      {
        type: "activity",
        ...base,
        operation: status === "running" ? "update" : "complete",
        activity: {
          id: `${participantId}:activity`,
          kind: "agent",
          // "processing" renders as "Working"; a finished run must not keep
          // saying so.
          label:
            status === "running"
              ? AGENT_CALL_ACTIVITY_LABEL
              : status === "failed"
                ? "failed"
                : "finished",
          detail: summarizeDelegatedActivity(ev.snapshot),
          status,
          participantId,
          scope: "external",
          source: agentNativeAgentReference(agent),
          // The A2A snapshot is already redacted and bounded at its producer.
          data: ev.snapshot,
          metadata: {
            sequence: ev.snapshot.sequence,
            durationMs: ev.snapshot.durationMs,
          },
        },
      },
    ];
  }
  if (
    ev.type === "agent_task" ||
    ev.type === "agent_task_update" ||
    ev.type === "agent_task_complete"
  ) {
    if (!ev.taskId) return [];
    const tasks = (input.message.backgroundTasks ??= new Map());
    const task = backgroundTask(ev, ev.taskId, tasks.get(ev.taskId));
    tasks.set(ev.taskId, task);
    return [
      {
        type: "task",
        ...base,
        operation:
          ev.type === "agent_task"
            ? agentNativeTaskOperation(task.status)
            : ev.type === "agent_task_update"
              ? "update"
              : "complete",
        task,
      },
    ];
  }
  if (ev.type === "rich_event" && ev.event) {
    const richEvent = ev.event;
    if (!richEvent.namespace.trim() || !richEvent.name.trim()) return [];
    return [
      {
        type: "extension",
        ...base,
        namespace: richEvent.namespace,
        name: richEvent.name,
        version: richEvent.version,
        data: richEvent.data,
        references: richEvent.references,
        metadata: definedMetadata({
          ...base.metadata,
          ...richEvent.metadata,
        }),
      },
    ];
  }
  if (ev.type === "loop_limit") {
    const maxIterations =
      typeof ev.maxIterations === "number" ? ev.maxIterations : undefined;
    const events: AgentChatRuntimeKnownEvent[] = [];
    if (input.message.started) {
      events.push({
        type: "message-done",
        ...base,
        message: {
          id: input.messageId,
          role: "assistant",
          content: input.message.content
            .filter(
              (
                part,
              ): part is Exclude<
                AgentNativeMessageContentState,
                { type: "tool-call" }
              > => part.type === "text" || part.type === "reasoning",
            )
            .map((part) => ({ ...part })),
          ...(input.message.omitFromPersistedHistory
            ? { metadata: { custom: { omitFromPersistedHistory: true } } }
            : {}),
        },
      });
    }
    events.push(
      {
        type: "error",
        ...base,
        error: `Agent stopped after ${maxIterations ?? "the configured"} iterations.`,
        code: "loop_limit",
        recoverable: true,
        retryable: false,
        ...(maxIterations === undefined ? {} : { details: { maxIterations } }),
      },
      { type: "done", ...base, reason: "error" },
    );
    return events;
  }
  // The server lost its own read of the run's progress; the run may still be
  // going, so this ends the stream, not the run.
  if (ev.type === "error" && runOutcomeForCode(ev.errorCode) === "unverified") {
    return [];
  }
  if (ev.type === "error" || ev.type === "missing_api_key") {
    const events: AgentChatRuntimeKnownEvent[] = [];
    if (input.message.started) {
      events.push({
        type: "message-done",
        ...base,
        message: {
          id: input.messageId,
          role: "assistant",
          content: input.message.content
            .filter(
              (
                part,
              ): part is Exclude<
                AgentNativeMessageContentState,
                { type: "tool-call" }
              > => part.type === "text" || part.type === "reasoning",
            )
            .map((part) => ({ ...part })),
          ...(input.message.omitFromPersistedHistory
            ? { metadata: { custom: { omitFromPersistedHistory: true } } }
            : {}),
        },
      });
    }
    events.push(
      {
        type: "error",
        ...base,
        error: ev.error ?? "Agent chat failed.",
        code: ev.errorCode,
        recoverable: ev.recoverable,
        details: ev.details,
      },
      { type: "done", ...base, reason: "error" },
    );
    return events;
  }
  if (ev.type === "done") {
    const userStoppedRun = ev.reason === "user";
    const durationMs = ev.durationMs;
    const pendingTools = input.message.content.filter(
      (part) => part.type === "tool-call" && part.result === undefined,
    );
    const messageContent = input.message.content.filter(
      (
        part,
      ): part is Exclude<
        AgentNativeMessageContentState,
        { type: "tool-call" }
      > => part.type === "text" || part.type === "reasoning",
    );
    const message: AgentChatRuntimeMessage = {
      id: input.messageId,
      role: "assistant",
      content: messageContent.map((part) => ({ ...part })),
      ...(input.message.omitFromPersistedHistory
        ? { metadata: { custom: { omitFromPersistedHistory: true } } }
        : {}),
    };
    if (
      !userStoppedRun &&
      !input.message.approvalPending &&
      !input.message.connectionPending &&
      pendingTools.length > 0
    ) {
      const names = pendingTools
        .map((part) => (part.type === "tool-call" ? part.toolName : ""))
        .filter(Boolean);
      const interrupted = [...new Set(names)];
      const messageText = interrupted.length
        ? `The agent stopped before ${interrupted.join(", ")} finished. Retry before assuming those actions completed.`
        : "The agent stopped before its actions finished. Retry before assuming they completed.";
      const interruptedMessage: AgentChatRuntimeMessage = {
        ...message,
        content: [...message.content, { type: "text", text: messageText }],
      };
      const events: AgentChatRuntimeKnownEvent[] = [];
      if (!input.message.started) {
        input.message.started = true;
        events.push({
          type: "message-start",
          ...base,
          message: { id: input.messageId, role: "assistant", content: [] },
        });
      }
      events.push(
        {
          type: "message-done",
          ...base,
          message: interruptedMessage,
        },
        {
          type: "error",
          ...base,
          error: messageText,
          code: "action_not_started",
          recoverable: true,
          retryable: true,
          details: { tools: interrupted },
        },
        { type: "done", ...base, reason: "error" },
      );
      return events;
    }
    const warning =
      userStoppedRun ||
      (ev.reason === "action_settled" &&
        !hasFailedOrUnknownToolResult(input.message.content)) ||
      input.message.approvalPending ||
      input.message.connectionPending
        ? null
        : appendMissingFinalResponseWarning(input.message.content);
    const completedMessage: AgentChatRuntimeMessage = {
      ...message,
      content: input.message.content
        .filter(
          (
            part,
          ): part is Exclude<
            AgentNativeMessageContentState,
            { type: "tool-call" }
          > => part.type === "text" || part.type === "reasoning",
        )
        .map((part) => ({ ...part })),
      ...(warning ||
      input.message.omitFromPersistedHistory ||
      durationMs !== undefined
        ? {
            metadata: {
              ...message.metadata,
              custom: {
                ...asRecord(message.metadata?.custom),
                ...(input.message.omitFromPersistedHistory
                  ? { omitFromPersistedHistory: true }
                  : {}),
                ...(warning ? { runWarning: warning } : {}),
                ...(durationMs === undefined
                  ? {}
                  : { [ASSISTANT_RUN_DURATION_METADATA_KEY]: durationMs }),
              },
            },
          }
        : {}),
    };
    const events: AgentChatRuntimeKnownEvent[] = [];
    if (warning && !input.message.started) {
      input.message.started = true;
      events.push({
        type: "message-start",
        ...base,
        message: { id: input.messageId, role: "assistant", content: [] },
      });
    }
    if (input.message.started) {
      events.push({
        type: "message-done",
        ...base,
        message: completedMessage,
      });
    }
    events.push({
      type: "done",
      ...base,
      reason: userStoppedRun
        ? "cancelled"
        : input.message.approvalPending || input.message.connectionPending
          ? "tool-use"
          : "complete",
    });
    return events;
  }
  return [];
}

const AGENT_NATIVE_APPROVED_TOOL_CALLS_METADATA_KEY =
  "agentNativeApprovedToolCalls";
const AGENT_NATIVE_APPROVED_TOOL_CALL_ASK_IDS_METADATA_KEY =
  "agentNativeApprovedToolCallAskIds";
const AGENT_NATIVE_CONTINUATION_TURN_ID_METADATA_KEY =
  "agentNativeContinuationTurnId";
const AGENT_NATIVE_INTERNAL_CONTINUATION_METADATA_KEY =
  "agentNativeInternalContinuation";

function metadataString(
  metadata: AgentChatRuntimeMetadata | undefined,
  key: string,
): string | undefined {
  const value = metadata?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function metadataStringList(
  metadata: AgentChatRuntimeMetadata | undefined,
  key: string,
): string[] | undefined {
  const value = metadata?.[key];
  if (!Array.isArray(value)) return undefined;
  const strings = value.filter(
    (item): item is string => typeof item === "string" && item.length > 0,
  );
  return strings.length > 0 ? strings : undefined;
}

/** The turn a continuation continues; a queued turn keeps its queue id. */
function agentNativeRequestTurnId(input: {
  turn: AgentChatRuntimeTurnInput;
  turnId: AgentChatRuntimeTurnId;
}): AgentChatRuntimeTurnId {
  return (
    metadataString(
      input.turn.metadata,
      AGENT_NATIVE_CONTINUATION_TURN_ID_METADATA_KEY,
    ) ??
    input.turn.queuePromotion?.turnId ??
    input.turnId
  );
}

function agentNativeTurnInitiator(
  metadata: AgentChatRuntimeMetadata | undefined,
): TurnInitiator {
  const custom = asRecord(metadata?.custom);
  const startedByChat =
    metadata?.[AGENT_NATIVE_INTERNAL_CONTINUATION_METADATA_KEY] === true ||
    metadata?.trackInRunsTray === true ||
    metadata?.hideUserMessage === true ||
    [
      AGENT_NATIVE_CONTINUATION_TURN_ID_METADATA_KEY,
      AGENT_NATIVE_APPROVED_TOOL_CALLS_METADATA_KEY,
      "approvedToolCalls",
      AUTO_CONTINUE_OF_RUN_METADATA_KEY,
      CONTINUE_OF_RUN_METADATA_KEY,
    ].some((key) => metadata?.[key] !== undefined) ||
    custom?.agentNativeRecoveryAction !== undefined ||
    custom?.agentNativeResumeAfterSetup === true;
  if (startedByChat) return "system";
  // A send deferred while the thread restored is still the sender's own.
  const fromApp =
    metadataString(metadata, "submitMessageId") !== undefined ||
    custom?.agentNativeDeferredFromApp === true;
  return fromApp ? "app" : "user";
}

function terminalRuntimeTurn(input: {
  sessionId: AgentChatRuntimeSessionId;
  turnId?: AgentChatRuntimeTurnId;
  reason: AgentChatRuntimeDoneReason;
}): AgentChatRuntimeTurn<AgentChatRuntimeKnownEvent> {
  return {
    id: input.turnId ?? createRuntimeId("turn"),
    sessionId: input.sessionId,
    events: (async function* () {
      yield { type: "done", reason: input.reason } as const;
    })(),
  };
}

/**
 * Where the runtime reports telemetry. It is injected rather than imported so
 * the runtime stays loadable without the browser analytics module.
 */
export interface AgentNativeChatRuntimeTelemetry {
  readonly onTurnSubmitted?: (report: TurnSubmittedReport) => void;
}

export function createAgentNativeChatRuntime(
  options: CreateAgentNativeChatRuntimeOptions = {},
  telemetry: AgentNativeChatRuntimeTelemetry = {},
): AgentChatRuntime<AgentChatRuntimeKnownEvent> {
  const actionScope =
    options.actionScope === undefined
      ? undefined
      : normalizeAgentActionScope(options.actionScope);
  const apiUrl = options.apiUrl ?? agentNativePath("/_agent-native/agent-chat");
  const runtimeId = options.id ?? "agent-native";
  const historyLimits = resolveStructuredHistoryLimits(options.historyLimits);
  const fetchImpl = options.fetch ?? fetch;
  const streamingUrl = options.streamingUrl?.trim() || agentChatStreamingUrl();
  const isSameOriginEndpoint = (url: string) => {
    if (typeof window === "undefined") return false;
    return new URL(url, window.location.href).origin === window.location.origin;
  };
  let streamFallbackWarningShown = false;
  const runtimeFetch: FetchLike = streamingUrl
    ? async (input, init) => {
        if (
          String(input) !== apiUrl ||
          String(init?.method ?? "POST").toUpperCase() !== "POST"
        ) {
          return fetchImpl(input, init);
        }

        const warnAndUsePrimary = (error: unknown) => {
          if (streamFallbackWarningShown || init?.signal?.aborted) return;
          streamFallbackWarningShown = true;
          console.warn(
            "[agent-chat] streaming origin auth handoff unavailable; using the primary chat route",
            error instanceof Error ? error.message : error,
          );
        };
        let token: string | undefined;
        try {
          const tokenResponse = await fetchImpl(
            `${apiUrl.replace(/\/+$/, "")}/stream-token`,
            {
              method: "GET",
              headers: { Accept: "application/json" },
              credentials: "same-origin",
              cache: "no-store",
              signal: init?.signal,
            },
          );
          if (!tokenResponse.ok) {
            throw new Error(`HTTP ${tokenResponse.status}`);
          }
          const payload: unknown = await tokenResponse.json();
          const candidate = asRecord(payload)?.token;
          if (typeof candidate !== "string" || !candidate.trim()) {
            throw new Error("missing token");
          }
          token = candidate;
        } catch (error) {
          if (init?.signal?.aborted) throw error;
          warnAndUsePrimary(error);
          return fetchImpl(input, init);
        }

        const headers = new Headers(init?.headers);
        headers.set("Authorization", `Bearer ${token}`);
        if (!isSameOriginEndpoint(streamingUrl)) {
          headers.delete("x-agent-native-session-id");
        }
        try {
          return await fetchImpl(streamingUrl, {
            ...init,
            headers,
            credentials: "omit",
          });
        } catch (error) {
          if (init?.signal?.aborted) throw error;
          warnAndUsePrimary(error);
          return fetchImpl(input, init);
        }
      }
    : fetchImpl;
  const messageStates = new Map<string, AgentNativeMessageProjectionState>();
  const deleteMessageState = (state: AgentNativeMessageProjectionState) => {
    for (const [key, candidate] of messageStates) {
      if (candidate === state) messageStates.delete(key);
    }
  };

  const nativeRuntime = createHttpAgentChatRuntime({
    id: runtimeId,
    kind: "agent-native",
    label: options.label ?? "Agent-Native",
    description:
      options.description ?? "Agent-Native's built-in chat transport.",
    endpoint: apiUrl,
    fetch: runtimeFetch,
    requestTurnId: agentNativeRequestTurnId,
    onTurnAccepted: ({ session, turn, requestTurnId, runId }) => {
      const metadata = turn.metadata;
      const custom = asRecord(metadata?.custom) ?? undefined;
      const initiator = agentNativeTurnInitiator(metadata);
      const requestMode =
        metadataString(metadata, "requestMode") ??
        metadataString(metadata, "mode") ??
        options.mode;
      const promptForMetadata = acceptedPromptForMetadata({
        initiator,
        ...(turn.prompt !== undefined ? { prompt: turn.prompt } : {}),
        ...(turn.messages ? { messages: turn.messages } : {}),
      });
      telemetry.onTurnSubmitted?.({
        turnId: requestTurnId,
        threadId: session.threadId ?? options.threadId,
        runId,
        surface:
          metadataString(metadata, "agentNativeSurface") ??
          DEFAULT_TURN_SURFACE,
        initiator,
        submitMessageId: metadataString(metadata, "submitMessageId"),
        recoveryOfRunId:
          metadataString(custom, "agentNativeRecoveryOfRunId") ??
          metadataString(metadata, CONTINUE_OF_RUN_METADATA_KEY) ??
          metadataString(metadata, AUTO_CONTINUE_OF_RUN_METADATA_KEY),
        requestMode,
        ...(promptForMetadata ? { promptForMetadata } : {}),
      });
    },
    beforeStartTurn: async ({ session, turn, turnId }) => {
      const metadata = turn.metadata;
      const isAdmittedContinuation =
        turn.queuePromotion !== undefined ||
        metadata?.[AGENT_NATIVE_INTERNAL_CONTINUATION_METADATA_KEY] === true ||
        metadataString(metadata, AUTO_CONTINUE_OF_RUN_METADATA_KEY) !==
          undefined ||
        metadataStringList(
          metadata,
          AGENT_NATIVE_APPROVED_TOOL_CALLS_METADATA_KEY,
        ) !== undefined;
      if (isAdmittedContinuation) return;
      const candidateEngine = metadata?.engine ?? options.engine;
      return requireAgentEngineConfiguredForDispatch({
        engine:
          typeof candidateEngine === "string" ? candidateEngine : undefined,
        source: {
          statusUrl: agentEngineStatusUrlForChatApi(apiUrl),
          fetch: fetchImpl,
          headers: () =>
            resolveHeaders(options.headers, {
              sessionId: session.id,
              turnId,
            }),
        },
      });
    },
    headers: async (input) => {
      const headers = await resolveHeaders(options.headers, input);
      headers.set("x-agent-native-surface", options.surface ?? "app");
      if (!isSameOriginEndpoint(apiUrl)) {
        headers.delete("x-agent-native-session-id");
      } else if (!headers.has("x-agent-native-session-id")) {
        const browserSessionId = getOrCreateAnalyticsSessionId();
        if (browserSessionId) {
          headers.set("x-agent-native-session-id", browserSessionId);
        }
      }
      // Tool calls read the user's zone from this header (getRequestTimezone);
      // without it every chat-run action saw no zone and quoted UTC.
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (timeZone && !headers.has("x-user-timezone")) {
        headers.set("x-user-timezone", timeZone);
      }
      const locale = getUiLocale();
      if (locale && !headers.has("x-user-locale")) {
        headers.set("x-user-locale", locale);
      }
      return headers;
    },
    capabilities: {
      ...DEFAULT_RUNTIME_CAPABILITIES,
      tools: {
        ...DEFAULT_RUNTIME_CAPABILITIES.tools!,
        approvals: true,
      },
      rich: {
        annotations: false,
        citations: false,
        widgets: true,
        clientEffects: false,
        uploadProgress: false,
        participants: true,
        interactions: true,
        tasks: true,
        taskGroups: false,
        extensions: true,
        connectionRequests: true,
      },
    },
    mapRequest: ({ session, turn, turnId, requestTurnId }) => {
      const latestUserMessage = [...(turn.messages ?? [])]
        .reverse()
        .find((message) => message.role === "user");
      const latestUserMessageIndex = latestUserMessage
        ? (turn.messages?.lastIndexOf(latestUserMessage) ?? -1)
        : -1;
      const messagesForHistory =
        latestUserMessage &&
        typeof latestUserMessage.id === "string" &&
        latestUserMessage.id.trim().length > 0 &&
        latestUserMessageIndex >= 0
          ? turn.messages!.filter(
              (message, index) =>
                message.role !== "user" ||
                message.id !== latestUserMessage.id ||
                !equivalentRuntimeContent(
                  message.content,
                  latestUserMessage.content,
                ) ||
                index === latestUserMessageIndex,
            )
          : turn.messages;
      const prompt =
        turn.prompt ??
        latestUserMessage?.content
          .map((part) => (part.type === "text" ? part.text : ""))
          .join("\n") ??
        "";
      const approvedToolCalls = metadataStringList(
        turn.metadata,
        AGENT_NATIVE_APPROVED_TOOL_CALLS_METADATA_KEY,
      );
      const approvedToolCallAskIds = metadataStringList(
        turn.metadata,
        AGENT_NATIVE_APPROVED_TOOL_CALL_ASK_IDS_METADATA_KEY,
      );
      const continuationTurnId = metadataString(
        turn.metadata,
        AGENT_NATIVE_CONTINUATION_TURN_ID_METADATA_KEY,
      );
      const autoContinueOfRunId = metadataString(
        turn.metadata,
        AUTO_CONTINUE_OF_RUN_METADATA_KEY,
      );
      const continueOfRunId = metadataString(
        turn.metadata,
        CONTINUE_OF_RUN_METADATA_KEY,
      );
      const continuationMessageState = continuationTurnId
        ? messageStates.get(continuationTurnId)
        : undefined;
      if (continuationMessageState) {
        messageStates.set(turnId, continuationMessageState);
      }
      const turnEngine = turn.metadata?.engine;
      const engine =
        typeof turnEngine === "string" && turnEngine.trim()
          ? turnEngine
          : options.engine;
      const currentAttachmentUrlSet = currentTurnAttachmentUrls(
        turn.attachments,
      );
      const history = nativeHistoryFromMessages(
        messagesForHistory,
        prompt,
        currentAttachmentUrlSet,
      );
      const loadedSkillSlugs = loadedSkillSlugsFromMessages(turn.messages);
      const pendingApprovalHistory =
        approvedToolCalls && continuationMessageState
          ? pendingApprovalRuntimeMessages(
              continuationMessageState,
              approvedToolCalls,
              approvedToolCallAskIds ?? [],
              historyLimits,
            )
          : { messages: [], omitted: false, toolHistoryOmitted: false };
      const structuredHistory = nativeStructuredHistoryFromMessages(
        messagesForHistory,
        prompt,
        currentAttachmentUrlSet,
        pendingApprovalHistory.messages,
        pendingApprovalHistory.omitted,
        pendingApprovalHistory.toolHistoryOmitted,
        approvedToolCalls,
        approvedToolCallAskIds,
        historyLimits,
      );
      // The transport requires a string here; a session without a thread id falls back
      // to the option, and an app without either has no thread to address.
      const requestThreadId = session.threadId ?? options.threadId ?? "";
      return {
        message: prompt,
        ...(latestUserMessage?.id
          ? { agentKitMessageId: latestUserMessage.id }
          : {}),
        displayMessage: prompt,
        history,
        ...(structuredHistory?.length ? { structuredHistory } : {}),
        ...(loadedSkillSlugs.length ? { loadedSkillSlugs } : {}),
        turnId: requestTurnId,
        threadId: requestThreadId,
        ...(turn.submissionPayload !== undefined
          ? {
              submissionPayload: submissionPayloadForRequest(
                turn.submissionPayload,
                {
                  threadId: requestThreadId,
                  ...(latestUserMessage?.id
                    ? { agentKitMessageId: latestUserMessage.id }
                    : {}),
                  text: prompt,
                  ...(turn.references ? { references: turn.references } : {}),
                  ...(turn.options ? { options: turn.options } : {}),
                },
              ),
            }
          : {}),
        ...(turn.references?.length ? { references: turn.references } : {}),
        ...(turn.options ? { options: turn.options } : {}),
        ...(turn.queuePromotion
          ? {
              queuedMessageId: turn.queuePromotion.messageId,
              queuedMessageClaimId: turn.queuePromotion.claimId,
            }
          : {}),
        ...(turn.metadata?.[AGENT_NATIVE_INTERNAL_CONTINUATION_METADATA_KEY] ===
        true
          ? { internalContinuation: true }
          : {}),
        ...(autoContinueOfRunId ? { autoContinueOfRunId } : {}),
        ...(continueOfRunId ? { continueOfRunId } : {}),
        ...(turn.metadata?.agentNativeSkipPendingSelectionContext === true
          ? { skipPendingSelectionContext: true }
          : {}),
        ...(approvedToolCalls ? { approvedToolCalls } : {}),
        ...(approvedToolCallAskIds ? { approvedToolCallAskIds } : {}),
        ...(approvedToolCallAskIds?.length === 1 &&
        turn.metadata?.agentNativeSkillReadAskId === approvedToolCallAskIds[0]
          ? { approvedSkillReadAskId: approvedToolCallAskIds[0] }
          : {}),
        ...(options.mode ? { mode: options.mode } : {}),
        ...((turn.model ?? options.model)
          ? { model: turn.model ?? options.model }
          : {}),
        ...(engine ? { engine } : {}),
        ...((turn.reasoningEffort ?? options.effort)
          ? { effort: turn.reasoningEffort ?? options.effort }
          : {}),
        ...(options.browserTabId ? { browserTabId: options.browserTabId } : {}),
        ...(options.scope ? { scope: options.scope } : {}),
        ...(actionScope === undefined ? {} : { actionScope }),
        ...(turn.attachments?.length ? { attachments: turn.attachments } : {}),
        ...(turn.metadata ? { metadata: turn.metadata } : {}),
      };
    },
    mapEvent: (
      event: unknown,
      context: {
        sessionId: AgentChatRuntimeSessionId;
        turnId?: AgentChatRuntimeTurnId;
      },
    ) => {
      const stateKey = context.turnId ?? context.sessionId;
      let state = messageStates.get(stateKey);
      if (!state) {
        state = {
          messageId: context.turnId
            ? `message-${context.turnId}`
            : createRuntimeId("message"),
          message: {
            content: [],
            started: false,
            approvalPending: false,
            pendingApprovalToolCallId: undefined,
            connectionPending: false,
          },
        };
        messageStates.set(stateKey, state);
      }
      const steered = steeredUserMessageEvent(event);
      if (steered) {
        const base = {
          sessionId: context.sessionId,
          ...(context.turnId === undefined ? {} : { turnId: context.turnId }),
          ...(steered.seq !== undefined
            ? { metadata: { seq: steered.seq } }
            : {}),
        };
        const userMessage: AgentChatRuntimeMessage = {
          id: steered.message.id,
          role: "user",
          content: [
            { type: "text", text: steered.message.text },
            ...steered.attachments,
          ],
          ...(steered.message.createdAt === undefined
            ? {}
            : { createdAt: steered.message.createdAt }),
          status: "complete",
        };
        const mappedSteer: AgentChatRuntimeKnownEvent[] = [
          ...(state.message.started
            ? [
                {
                  type: "message-done" as const,
                  ...base,
                  message: {
                    id: state.messageId,
                    role: "assistant" as const,
                    content: [],
                    ...(state.message.omitFromPersistedHistory
                      ? {
                          metadata: {
                            custom: { omitFromPersistedHistory: true },
                          },
                        }
                      : {}),
                    status: "complete" as const,
                  },
                },
              ]
            : []),
          { type: "message-start", ...base, message: userMessage },
          { type: "message-done", ...base, message: userMessage },
        ];
        // The run's output after the delivered message is a new reply, under
        // the id the server saves it with.
        state.messageId = steered.continuationMessageId;
        state.message.content = [];
        state.message.started = false;
        state.message.omitFromPersistedHistory = false;
        return mappedSteer;
      }
      if (
        event &&
        typeof event === "object" &&
        (event as { omitFromPersistedHistory?: unknown })
          .omitFromPersistedHistory === true
      ) {
        state.message.omitFromPersistedHistory = true;
      }
      const mapped = mapAgentNativeEvent(event, {
        sessionId: context.sessionId,
        turnId: context.turnId,
        messageId: state.messageId,
        message: state.message,
      });
      // A call the turn ended or failed under never reports its own end, so
      // its held text is written before the reply closes.
      const closing = mapped.findIndex(
        (item) =>
          item.type === "message-done" ||
          item.type === "done" ||
          item.type === "error",
      );
      if (closing >= 0 && state.message.agentCallText?.size) {
        const base = {
          sessionId: context.sessionId,
          ...(context.turnId === undefined ? {} : { turnId: context.turnId }),
        };
        const messages = [...state.message.agentCallText].flatMap(
          ([participantId, held]) => {
            const message = takeAgentCallMessage(participantId, held, base);
            return message ? [message] : [];
          },
        );
        mapped.splice(closing, 0, ...messages);
      }
      if (
        mapped.some(
          (item) => item.type === "done" && item.reason !== "tool-use",
        )
      ) {
        deleteMessageState(state);
      }
      return mapped;
    },
    continueTurn: ({ session, continuation, previousTurn, startTurn }) => {
      // Only the continuation that names a stopped run continues it; an approval
      // or connection answered later is not another continuation of that run.
      const {
        [AUTO_CONTINUE_OF_RUN_METADATA_KEY]: _autoContinueOf,
        [CONTINUE_OF_RUN_METADATA_KEY]: _continueOf,
        [AGENT_NATIVE_APPROVED_TOOL_CALLS_METADATA_KEY]: _approvedToolCalls,
        [AGENT_NATIVE_APPROVED_TOOL_CALL_ASK_IDS_METADATA_KEY]:
          _approvedToolCallAskIds,
        agentNativeSkillReadAskId: _skillReadAskId,
        ...previousMetadata
      } = previousTurn?.metadata ?? {};
      const continuationMetadata = { ...continuation.metadata };
      delete continuationMetadata.agentNativeSkillReadAskId;
      const continuationTurnId =
        metadataString(
          previousTurn?.metadata,
          AGENT_NATIVE_CONTINUATION_TURN_ID_METADATA_KEY,
        ) ?? continuation.turnId;
      delete continuationMetadata[
        AGENT_NATIVE_APPROVED_TOOL_CALLS_METADATA_KEY
      ];
      delete continuationMetadata[
        AGENT_NATIVE_APPROVED_TOOL_CALL_ASK_IDS_METADATA_KEY
      ];
      const turnToContinue = continuation.attachments?.length
        ? { ...previousTurn, attachments: continuation.attachments }
        : previousTurn;
      const { submissionPayload: _submissionPayload, ...continuationTurn } =
        turnToContinue ?? {};
      const approval = continuation.approval;
      const connection = continuation.connection;
      const messageStateKey = continuation.turnId ?? session.id;
      if (connection) {
        if (connection.status === "declined") {
          messageStates.delete(messageStateKey);
          return terminalRuntimeTurn({
            sessionId: session.id,
            turnId: continuation.turnId,
            reason: "complete",
          });
        }
        const messageState = messageStates.get(messageStateKey);
        if (messageState) messageState.message.connectionPending = false;
        return startTurn({
          ...continuationTurn,
          prompt:
            continuation.prompt ??
            `The ${connection.id} connection is now available. Continue the requested work.`,
          metadata: {
            ...previousMetadata,
            ...continuationMetadata,
            [AGENT_NATIVE_CONTINUATION_TURN_ID_METADATA_KEY]:
              continuationTurnId,
            [AGENT_NATIVE_INTERNAL_CONTINUATION_METADATA_KEY]: true,
          },
          abortSignal: continuation.abortSignal,
        });
      }
      if (!approval) {
        if (!continuation.prompt?.trim()) {
          throw new Error(
            "Agent-Native continuation requires an approval or prompt.",
          );
        }
        const messageState = messageStates.get(messageStateKey);
        if (messageState) messageState.message.approvalPending = false;
        return startTurn({
          ...continuationTurn,
          prompt: continuation.prompt,
          metadata: {
            ...previousMetadata,
            ...continuationMetadata,
            [AGENT_NATIVE_CONTINUATION_TURN_ID_METADATA_KEY]:
              continuationTurnId,
            [AGENT_NATIVE_INTERNAL_CONTINUATION_METADATA_KEY]: true,
          },
          abortSignal: continuation.abortSignal,
        });
      }
      if (!approval.approved) {
        return (async () => {
          const threadId = session.threadId ?? options.threadId ?? session.id;
          const headers = await resolveHeaders(options.headers, {
            sessionId: session.id,
            turnId: continuation.turnId,
          });
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
          const response = await fetchImpl(
            `${apiUrl.replace(/\/+$/, "")}/threads/${encodeURIComponent(threadId)}/approval-resolution`,
            {
              method: "POST",
              headers,
              credentials: "same-origin",
              body: JSON.stringify({
                approvalId: approval.id,
                decision: "deny",
              }),
            },
          );
          let denialResolved = response.ok;
          if (!denialResolved && response.status === 409) {
            try {
              const body = asRecord(await response.clone().json());
              denialResolved = body?.code === "approval_not_pending";
            } catch {
              // coercion-ok: Preserve the original HTTP failure when conflict details are unreadable.
            }
          }
          if (!denialResolved) {
            throw new Error(await readErrorText(response));
          }
          messageStates.delete(messageStateKey);
          return terminalRuntimeTurn({
            sessionId: session.id,
            turnId: continuation.turnId,
            reason: "complete",
          });
        })();
      }
      const messageState = messageStates.get(messageStateKey);
      const approvalParts = [
        ...(turnToContinue?.messages ?? []).flatMap(
          (message) => message.content,
        ),
        ...(messageState?.message.content ?? []),
      ].filter(
        (part) =>
          part.type === "tool-call" &&
          (part.approval?.askId === approval.id ||
            part.approval?.approvalKey === approval.id),
      );
      if (approvalParts.length > 1) {
        throw approvedToolHistoryError(
          "approved_tool_call_history_ambiguous",
          422,
        );
      }
      const approvalPart = approvalParts[0];
      const approvalKey =
        approvalPart?.type === "tool-call"
          ? approvalPart.approval?.approvalKey
          : undefined;
      const approvalAskId =
        approvalPart?.type === "tool-call"
          ? approvalPart.approval?.askId
          : undefined;
      if (!approvalKey) {
        throw approvedToolHistoryError(
          "approved_tool_call_history_missing",
          422,
        );
      }
      if (messageState) messageState.message.approvalPending = false;
      return startTurn({
        ...continuationTurn,
        prompt:
          continuation.prompt ??
          "The approved action has run. Do not repeat it; use its result in your reply.",
        metadata: {
          ...previousMetadata,
          ...continuationMetadata,
          [AGENT_NATIVE_APPROVED_TOOL_CALLS_METADATA_KEY]: [approvalKey],
          ...(approvalAskId
            ? {
                ...(approval.metadata?.approveSkillRead === true
                  ? { agentNativeSkillReadAskId: approvalAskId }
                  : {}),
                [AGENT_NATIVE_APPROVED_TOOL_CALL_ASK_IDS_METADATA_KEY]: [
                  approvalAskId,
                ],
              }
            : {}),
          [AGENT_NATIVE_CONTINUATION_TURN_ID_METADATA_KEY]: continuationTurnId,
          [AGENT_NATIVE_INTERNAL_CONTINUATION_METADATA_KEY]: true,
        },
        abortSignal: continuation.abortSignal,
      });
    },
    cancelEndpoint: (input) =>
      input.runId
        ? `${apiUrl}/runs/${encodeURIComponent(input.runId)}/abort`
        : null,
    resumeEndpoint: (input) =>
      input.runId
        ? `${apiUrl}/runs/${encodeURIComponent(input.runId)}/events?after=${input.after ?? 0}`
        : null,
  });

  const readRunState = async (
    input: AgentChatRuntimeReadRunStateInput,
  ): Promise<ServerRunState> => {
    // Asking again cannot change these answers, so they are not retryable.
    const unreadable = (message: string, status?: number) =>
      Object.assign(new TypeError(message), {
        code: "run_state_unreadable",
        retryable: false,
        ...(status === undefined ? {} : { status }),
      });
    const threadId = input.sessionId ?? options.threadId;
    if (!threadId || (!input.runId && !input.turnId)) {
      throw unreadable(
        "Reading an agent run's state needs its thread and a run or turn ID.",
      );
    }
    const query = new URLSearchParams({ threadId });
    if (input.runId) query.set("runId", input.runId);
    if (input.turnId) query.set("turnId", input.turnId);
    if (input.includePendingConnectionRequest) {
      query.set("includePendingConnectionRequest", "true");
    }
    const headers = await resolveHeaders(options.headers, input);
    headers.set("x-agent-native-surface", options.surface ?? "app");
    const response = await runtimeFetch(
      `${apiUrl.replace(/\/+$/, "")}/runs/latest?${query}`,
      {
        headers,
        credentials: "same-origin",
        cache: "no-store",
        signal: input.abortSignal,
      },
    );
    if (response.status === 404) {
      return {
        status: "missing",
        ...(input.includePendingConnectionRequest
          ? { pendingConnectionRequestId: null }
          : {}),
      };
    }
    if (!response.ok) throw await readHttpRuntimeError(response);
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      // A connection cut mid-body is transient; a body that is not JSON is not.
      if (!(error instanceof SyntaxError)) throw error;
      throw unreadable(
        "Agent chat run state is unreadable (the body is not JSON).",
        response.status,
      );
    }
    const value = asRecord(body);
    const runId = value?.runId;
    const status = value?.status;
    if (
      typeof runId !== "string" ||
      !runId.trim() ||
      !isServerRunStatus(status)
    ) {
      throw unreadable(
        `Agent chat run state is unreadable (run ${String(runId)}, status ${String(status)}).`,
        response.status,
      );
    }
    const pendingConnectionRequestId = value?.pendingConnectionRequestId;
    const startMessageId = value?.startMessageId;
    if (
      input.includePendingConnectionRequest &&
      (!value || !Object.hasOwn(value, "pendingConnectionRequestId"))
    ) {
      throw unreadable(
        "Agent chat run state is unreadable (pending connection request was not returned).",
        response.status,
      );
    }
    if (
      startMessageId !== undefined &&
      (typeof startMessageId !== "string" || !startMessageId.trim())
    ) {
      throw unreadable(
        "Agent chat run state is unreadable (start message ID is invalid).",
        response.status,
      );
    }
    if (
      pendingConnectionRequestId !== undefined &&
      pendingConnectionRequestId !== null &&
      (typeof pendingConnectionRequestId !== "string" ||
        !pendingConnectionRequestId.trim())
    ) {
      throw unreadable(
        "Agent chat run state is unreadable (pending connection request ID is invalid).",
        response.status,
      );
    }
    return {
      status,
      runId,
      ...(typeof value?.turnId === "string" && value.turnId
        ? { turnId: value.turnId }
        : {}),
      ...(typeof startMessageId === "string" ? { startMessageId } : {}),
      ...(typeof value?.startedAt === "number" &&
      Number.isFinite(value.startedAt)
        ? { startedAt: value.startedAt }
        : {}),
      ...(typeof value?.dispatchMode === "string"
        ? { dispatchMode: value.dispatchMode }
        : {}),
      terminalReason:
        typeof value?.terminalReason === "string" ? value.terminalReason : null,
      ...(pendingConnectionRequestId === undefined
        ? {}
        : { pendingConnectionRequestId }),
    };
  };

  const runtime: AgentChatRuntime<AgentChatRuntimeKnownEvent> = {
    ...nativeRuntime,
    readRunState,
    resume: async (input) => {
      const threadId = input.sessionId ?? options.threadId;
      if (!threadId || !input.runId) return nativeRuntime.resume!(input);
      // A run id alone is enough: the server derives its turn.
      const state = await readRunState(input);
      if (state.status === "missing") {
        throw Object.assign(new Error(`Agent run ${input.runId} not found`), {
          code: "run_record_missing",
          retryable: false,
          status: 404,
        });
      }
      const events = await nativeRuntime.subscribe!({
        ...input,
        runId: state.runId,
        after: state.runId === input.runId ? input.after : 0,
      });
      return {
        id: input.turnId ?? state.turnId ?? input.runId,
        sessionId: threadId,
        runId: state.runId,
        metadata: {
          ...input.metadata,
          [AGENT_NATIVE_RUN_RESUME_STATE_METADATA_KEY]: {
            status: state.status,
            dispatchMode: state.dispatchMode,
            startedAt: state.startedAt,
          },
        },
        events,
      };
    },
  };
  agentNativeChatRuntimes.add(runtime);
  return runtime;
}

const agentNativeChatRuntimes = new WeakSet<object>();

export function isAgentNativeChatRuntime(
  runtime: AgentChatRuntime | undefined,
): boolean {
  return runtime !== undefined && agentNativeChatRuntimes.has(runtime);
}

const SERVER_RUN_STATUSES = [
  "running",
  "completed",
  "truncated",
  "errored",
  "aborted",
] as const;

function isServerRunStatus(
  value: unknown,
): value is (typeof SERVER_RUN_STATUSES)[number] {
  return SERVER_RUN_STATUSES.includes(
    value as (typeof SERVER_RUN_STATUSES)[number],
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * One line for a delegated agent's live work: the tool it is running (and on
 * what), or the tail of what it is saying, so a remote coding agent's progress
 * reads as progress instead of a bare phase name.
 */
function summarizeDelegatedActivity(snapshot: {
  activePhase?: string;
  toolCalls?: Array<{ name?: string; status?: string; input?: string }>;
  reasoning?: string[];
  responseText?: string;
}): string | undefined {
  const tools = snapshot.toolCalls ?? [];
  const lastTool = tools[tools.length - 1];
  const doneCount = tools.filter((tool) => tool.status !== "running").length;
  const toolTarget = (input?: string) => {
    if (!input) return "";
    try {
      const parsed = JSON.parse(input) as Record<string, unknown>;
      const target =
        parsed.file ??
        parsed.file_path ??
        parsed.filePath ??
        parsed.path ??
        parsed.command;
      return typeof target === "string" ? ` ${target}` : "";
    } catch {
      // coercion-ok: tool input is free text when it is not JSON.
      return "";
    }
  };
  if (snapshot.activePhase === "complete") {
    return tools.length
      ? `Done · ${tools.length} step${tools.length === 1 ? "" : "s"}`
      : "Done";
  }
  if (snapshot.activePhase === "tool" && lastTool?.name) {
    return `${lastTool.name}${toolTarget(lastTool.input)} · ${doneCount}/${tools.length}`;
  }
  const text =
    snapshot.responseText ??
    snapshot.reasoning?.[snapshot.reasoning.length - 1];
  if (text) {
    const oneLine = text.replace(/\s+/g, " ").trim();
    return oneLine.length > 90 ? `${oneLine.slice(0, 89)}…` : oneLine;
  }
  return snapshot.activePhase;
}
