import {
  getEngineCredentialOwner,
  getEngineLlmConnectionSource,
} from "../agent/engine/credential-owner.js";
import { credentialStateTrackingProperties } from "../agent/engine/credential-state.js";
import { runErrorTelemetryProperties } from "../agent/engine/error-telemetry.js";
import { currentLeaseRenewalDiagnostics } from "../agent/lease-renewal-diagnostics.js";
import type {
  ModelAttemptMetrics,
  ModelAttemptObserver,
  ModelAttemptStartObserver,
} from "../agent/model-attempt.js";
import type {
  AgentLoopOutcome,
  AgentLoopUsage,
} from "../agent/production-agent.js";
import { IncompleteAgentRunError } from "../agent/run-errors.js";
import { isToolDoneFailure } from "../agent/tool-done-error.js";
import type { AgentChatEvent, AgentToolInput } from "../agent/types.js";
import { captureError } from "../server/capture-error.js";
import {
  getRequestContext,
  getRequestOrgId,
} from "../server/request-context.js";
import {
  hostedModelExperimentVariant,
  singleNonHostedAssignment,
} from "./hosted-model-experiment.js";
import {
  MAX_AI_CONTENT_BYTES,
  MAX_AI_SPANS_PER_RUN,
  boundAiContent,
  emitAiSpanEvent,
  emitAiTraceEvent,
  resolveAiError,
  toAiErrorDetail,
  toPostHogMessages,
} from "./posthog-ai.js";
import {
  sanitizeToolErrorMessage,
  TOOL_ERROR_DETAIL_METADATA_KEY,
  toolErrorSignature,
} from "./trace-error.js";
import {
  redactCapturedString,
  redactSensitiveFields,
} from "./trace-redaction.js";
export { redactSensitiveFields } from "./trace-redaction.js";
import { llmConnectionTrackingProperties } from "../shared/llm-connection.js";
import { shouldOmitChatEventFromHistory } from "../shared/private-snapshot.js";
import {
  recordAgentToolCall,
  recordGenAiChat,
  recordTraceWriteFailure,
  type TraceWriteStage,
} from "./metrics.js";
import {
  type AgentSpan,
  type AgentSpanAttributeValue,
  endAgentSpan,
  startAgentSpan,
  withAgentSpanContext,
} from "./tracing.js";
import { trackingIdentityProperties } from "./tracking-identity.js";
import type { TraceSpan, TraceSummary, ObservabilityConfig } from "./types.js";

type TelemetrySpanEnd = NonNullable<Parameters<typeof endAgentSpan>[1]>;

function endRunTelemetrySpan(
  span: AgentSpan | null,
  { errorCode, ...result }: TelemetrySpanEnd & { errorCode?: string },
): void {
  if (result.status !== "error") {
    endAgentSpan(span, result);
    return;
  }
  const code = errorCode ?? result.attributes?.["agent.terminal_code"];
  const { error_code, error_cause } = runErrorTelemetryProperties(
    typeof code === "string" ? code : undefined,
    result.errorMessage,
  );
  endAgentSpan(span, {
    ...result,
    errorMessage: `Agent run failed (${error_code})`,
    attributes: {
      ...result.attributes,
      "agent.error_code": error_code,
      "agent.error_cause": error_cause,
    },
  });
}

function endToolTelemetrySpan(
  span: AgentSpan | null,
  result: TelemetrySpanEnd,
): void {
  endAgentSpan(
    span,
    result.status === "error"
      ? { ...result, errorMessage: "Tool call failed" }
      : result,
  );
}

function spanId(): string {
  return `span-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type BoundedAssistantText = {
  parts: string[];
  byteLength: number;
  truncated: boolean;
};

const ASSISTANT_CAPTURE_RESERVE_BYTES = 1024;
const ASSISTANT_OUTPUT_TRUNCATION_MARKER = "\n[truncated]";

function utf8Prefix(
  value: string,
  maxBytes: number,
): {
  text: string;
  byteLength: number;
} {
  let byteLength = 0;
  let end = 0;
  for (const character of value) {
    const codePoint = character.codePointAt(0)!;
    const characterBytes =
      character.length === 2
        ? 4
        : codePoint <= 0x7f
          ? 1
          : codePoint <= 0x7ff
            ? 2
            : 3;
    if (byteLength + characterBytes > maxBytes) break;
    byteLength += characterBytes;
    end += character.length;
  }
  return { text: value.slice(0, end), byteLength };
}

function utf8ByteLength(value: string): number {
  return utf8Prefix(value, Number.POSITIVE_INFINITY).byteLength;
}

function appendBoundedAssistantText(
  capture: BoundedAssistantText,
  text: string,
): void {
  const remaining =
    MAX_AI_CONTENT_BYTES - ASSISTANT_CAPTURE_RESERVE_BYTES - capture.byteLength;
  if (remaining <= 0) {
    if (text.length > 0) capture.truncated = true;
    return;
  }

  const prefix = utf8Prefix(text, remaining);
  if (prefix.text) capture.parts.push(prefix.text);
  capture.byteLength += prefix.byteLength;
  if (prefix.text.length < text.length) capture.truncated = true;
}

function createBoundedAssistantText(): BoundedAssistantText {
  return { parts: [], byteLength: 0, truncated: false };
}

function redactCapturedError(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return redactCapturedString(
    typeof value === "string" ? value : String(value),
  );
}

function boundAssistantOutput(
  content: string,
  toolCalls: Array<{
    type: "function";
    id: string;
    function: { name: string; arguments?: unknown };
  }>,
  alreadyTruncated: boolean,
): { value: unknown; truncated: boolean } {
  const makeOutput = (assistantContent: string) => [
    {
      role: "assistant",
      content: assistantContent,
      ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
    },
  ];
  const complete = makeOutput(content);
  if (
    !alreadyTruncated &&
    utf8ByteLength(JSON.stringify(complete)) <= MAX_AI_CONTENT_BYTES
  ) {
    return { value: complete, truncated: false };
  }

  let low = 0;
  let high = utf8ByteLength(content);
  let best: unknown;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const prefix = utf8Prefix(content, middle).text;
    const candidate = makeOutput(
      `${prefix}${ASSISTANT_OUTPUT_TRUNCATION_MARKER}`,
    );
    if (utf8ByteLength(JSON.stringify(candidate)) <= MAX_AI_CONTENT_BYTES) {
      best = candidate;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return best === undefined
    ? boundAiContent(makeOutput(ASSISTANT_OUTPUT_TRUNCATION_MARKER))
    : { value: best, truncated: true };
}

function llmProviderFromEngine(
  engineName: string | undefined,
  model: string,
): string {
  const engine = engineName?.trim();
  if (engine?.startsWith("ai-sdk:")) return engine.slice("ai-sdk:".length);
  if (engine) return engine;
  if (/claude|anthropic/i.test(model)) return "anthropic";
  if (/gpt|openai|codex/i.test(model)) return "openai";
  if (/gemini|google/i.test(model)) return "google";
  return "unknown";
}

function costUsdFromCenticents(value: number): number {
  return Math.round((value / 10_000) * 1_000_000) / 1_000_000;
}

interface TimeInterval {
  start: number;
  end: number;
}

function coveredDurationMs(intervals: TimeInterval[]): number {
  if (intervals.length === 0) return 0;
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  let covered = 0;
  let { start: openStart, end: openEnd } = sorted[0];
  for (const { start, end } of sorted.slice(1)) {
    if (start > openEnd) {
      covered += openEnd - openStart;
      openStart = start;
      openEnd = end;
    } else if (end > openEnd) {
      openEnd = end;
    }
  }
  return covered + (openEnd - openStart);
}

function spanIntervals(spans: TraceSpan[]): TimeInterval[] {
  return spans.map((s) => ({
    start: s.createdAt,
    end: s.createdAt + Math.max(0, s.durationMs),
  }));
}

function aiTraceMetadataProperties(
  metadata: Record<string, unknown> | null,
): Record<string, unknown> {
  if (!metadata) return {};
  const properties: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (key === "error_message" || key === "errorMessage") continue;
    if (value === undefined || value === null) continue;
    const scalar =
      typeof value === "string"
        ? value.slice(0, 200)
        : typeof value === "number" || typeof value === "boolean"
          ? value
          : undefined;
    if (scalar === undefined) continue;
    properties[`run_${key}`] = scalar;
  }
  return properties;
}

const MAX_TRACKED_GENERATION_TOOL_CALLS = 50;

const EXPECTED_CONTINUATION_REASONS = new Set(["run_timeout", "auto_continue"]);
const HTTP_STATUS_OK = 200;

type GenerationToolCall = {
  name: string;
  started_offset_ms: number;
  duration_ms: number;
  status: "success" | "error";
  error_class:
    | "input_invalid"
    | "rejected"
    | "tool_error"
    | "legacy_inferred_error"
    | "interrupted"
    | null;
  /** What the call did: nothing, a write, or possibly a write. */
  outcome: "no_side_effect" | "unknown" | "completed";
  /** Failing argument paths of an `input_invalid` call; absent otherwise. */
  invalid_paths?: string[];
};

type ToolCallTracking = Pick<
  GenerationToolCall,
  "error_class" | "outcome" | "invalid_paths"
>;

/** Failure class, effect and failing fields of one tool call, for tools[] and its tool span. */
function toolCallTracking(
  event: Extract<AgentChatEvent, { type: "tool_done" }>,
  isError: boolean,
): ToolCallTracking {
  const explicitError = event.isError === true;
  return {
    error_class: !isError
      ? null
      : explicitError
        ? (event.errorClass ?? "tool_error")
        : "legacy_inferred_error",
    outcome: event.outcomeUnknown
      ? "unknown"
      : event.completedSideEffect === true
        ? "completed"
        : "no_side_effect",
    ...(event.invalidPaths?.length
      ? { invalid_paths: event.invalidPaths }
      : {}),
  };
}

function prepareCapturedModelInput(messages: unknown): unknown {
  return redactSensitiveFields(toPostHogMessages(messages));
}

export function httpStatusFromError(err: unknown): number | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const candidate =
    (err as { statusCode?: unknown }).statusCode ??
    (err as { status?: unknown }).status;
  return typeof candidate === "number" && Number.isInteger(candidate)
    ? candidate
    : undefined;
}

function emitLlmGenerationTrackingEvent(args: {
  runId: string;
  threadId: string | null;
  turnId?: string;
  userId: string | null;
  parentSpanId: string;
  llmSpanId: string;
  engineName: string | undefined;
  model: string;
  inputTokens: number | undefined;
  outputTokens: number | undefined;
  cacheReadTokens: number | undefined;
  cacheWriteTokens: number | undefined;
  /** Same "unknown vs zero" rule as the token fields — cost is derived from
   *  them and is equally unmeasurable when they were never reported. */
  costCentsX100: number | undefined;
  durationMs: number;
  llmDurationMs: number;
  llmDurationMeasured: boolean;
  llmCallCount: number;
  stopReason?: string;
  /** Elapsed ms from run start to the first non-heartbeat engine event.
   *  Undefined when no such event ever arrived (the run never produced a
   *  token before being aborted) — never coerced to 0. */
  firstTokenMs: number | undefined;
  status: "success" | "error";
  errorMessage: string | null;
  errorCode?: string;
  httpStatus?: number;
  toolCalls: number;
  successfulTools: number;
  failedTools: number;
  tools: GenerationToolCall[];
  toolsTruncated: boolean;
  terminalOutcome?: AgentLoopOutcome;
  delegation?: {
    protocol: "a2a" | "mcp" | "agent-team";
    callerApp?: string;
    taskId?: string;
    parentRunId?: string;
    parentTurnId?: string;
  };
  createdAt: number;
  endedAt: number;
  experimentAssignments?: Array<{
    experimentId: string;
    variantId: string;
  }>;
  singularExperimentAssignment?: {
    experimentId: string;
    variantId: string;
  };
  modelSelectionSource?: string;
  aiInput?: unknown;
  aiOutputChoices?: unknown;
  aiInputTruncated?: boolean;
  aiOutputTruncated?: boolean;
  browserSessionId?: string;
}): void {
  const provider = llmProviderFromEngine(args.engineName, args.model);
  const costUsd =
    args.costCentsX100 !== undefined
      ? costUsdFromCenticents(args.costCentsX100)
      : undefined;
  const totalTokens =
    args.inputTokens !== undefined && args.outputTokens !== undefined
      ? args.inputTokens + args.outputTokens
      : undefined;
  const error = args.errorMessage ?? undefined;
  const terminalCode =
    args.terminalOutcome?.state === "failed" ||
    args.terminalOutcome?.state === "input_required"
      ? args.terminalOutcome.code
      : undefined;
  const terminalRetryable =
    args.terminalOutcome?.state === "failed"
      ? args.terminalOutcome.retryable
      : undefined;
  const properties: Record<string, unknown> = {
    ...trackingIdentityProperties(),
    source: "agent_observability",
    span_type: "llm_call",
    run_id: args.runId,
    thread_id: args.threadId,
    turn_id: args.turnId,
    parent_span_id: args.parentSpanId,
    span_id: args.llmSpanId,
    model: args.model,
    provider,
    input_tokens: args.inputTokens,
    output_tokens: args.outputTokens,
    total_tokens: totalTokens,
    cache_read_tokens: args.cacheReadTokens,
    cache_write_tokens: args.cacheWriteTokens,
    cost_cents_x100: args.costCentsX100,
    cost_usd: costUsd,
    duration_ms: args.durationMs,
    stop_reason: args.stopReason,
    time_to_first_token_ms: args.firstTokenMs,
    status: args.status,
    tool_calls: args.toolCalls,
    successful_tools: args.successfulTools,
    failed_tools: args.failedTools,
    tools: args.tools,
    tools_truncated: args.toolsTruncated,
    terminal_state: args.terminalOutcome?.state,
    terminal_code: terminalCode,
    terminal_retryable: terminalRetryable,
    delegated: args.delegation ? true : undefined,
    delegation_protocol: args.delegation?.protocol,
    caller_app: args.delegation?.callerApp,
    delegation_task_id: args.delegation?.taskId,
    a2a_task_id:
      args.delegation?.protocol === "a2a" ? args.delegation.taskId : undefined,
    parent_run_id: args.delegation?.parentRunId,
    parent_turn_id: args.delegation?.parentTurnId,
    model_selection_source: args.modelSelectionSource,
    created_at: new Date(args.createdAt).toISOString(),
    created_at_ms: args.createdAt,
    ended_at: new Date(args.endedAt).toISOString(),
    ended_at_ms: args.endedAt,
    $ai_trace_id: args.runId,
    $ai_session_id: args.threadId ?? undefined,
    $ai_span_id: args.llmSpanId,
    $ai_span_name: args.model,
    $ai_parent_id: args.runId,
    $ai_model: args.model,
    $ai_provider: provider,
    $ai_input_tokens: args.inputTokens,
    $ai_output_tokens: args.outputTokens,
    $ai_latency: Math.round(args.llmDurationMs) / 1000,
    $ai_is_error: args.status === "error",
    $ai_error: resolveAiError(
      args.status === "error",
      toAiErrorDetail(error, {
        state: args.terminalOutcome?.state,
        code: terminalCode ?? args.errorCode,
        retryable: terminalRetryable,
      }),
    ),
    $ai_error_type:
      args.status === "error" ? (terminalCode ?? "llm_error") : undefined,
    $ai_stream: true,
    $ai_cache_read_input_tokens: args.cacheReadTokens,
    $ai_cache_creation_input_tokens: args.cacheWriteTokens,
    $ai_request_count: args.llmCallCount,
    $ai_stop_reason: args.stopReason,
    $ai_http_status: args.httpStatus,
    $ai_total_cost_usd: costUsd,
    $ai_input: args.aiInput,
    $ai_output_choices: args.aiOutputChoices,
    input_truncated: args.aiInputTruncated || undefined,
    output_truncated: args.aiOutputTruncated || undefined,
    latency_source: args.llmDurationMeasured ? "measured" : "derived",
    $ai_time_to_first_token:
      args.firstTokenMs === undefined
        ? undefined
        : Math.round(args.firstTokenMs) / 1000,
    $session_id: args.browserSessionId,
  };
  if (args.experimentAssignments?.length) {
    properties.experiment_ids = args.experimentAssignments
      .map((assignment) => assignment.experimentId)
      .join(",");
    properties.experiment_variants = args.experimentAssignments
      .map((assignment) => assignment.variantId)
      .join(",");
    const singular = singleNonHostedAssignment(
      args.experimentAssignments,
      args.singularExperimentAssignment,
    );
    if (singular) {
      properties.experiment_id = singular.experimentId;
      properties.experiment_variant = singular.variantId;
    }
  }
  properties.hosted_model_experiment_variant = hostedModelExperimentVariant(
    args.experimentAssignments,
  );

  for (const key of Object.keys(properties)) {
    if (properties[key] === undefined) delete properties[key];
  }

  try {
    void import("../tracking/registry.js")
      .then(({ track }) => {
        track("$ai_generation", properties, {
          userId: args.userId ?? undefined,
          occurredAt: args.createdAt,
        });
      })
      .catch(() => {});
  } catch {
    // Tracking must never affect the agent run or trace persistence.
  }
}

function buildGenerationContent(args: {
  config: ObservabilityConfig;
  messages: unknown;
  assistantText: string;
  assistantTextTruncated?: boolean;
  toolSpans: TraceSpan[];
  toolCallIds: Map<string, string>;
}): {
  aiInput?: unknown;
  aiOutputChoices?: unknown;
  aiInputTruncated?: boolean;
  aiOutputTruncated?: boolean;
} {
  const { config } = args;

  const input = config.capturePrompts
    ? boundAiContent(args.messages)
    : undefined;

  const toolCalls = args.toolSpans
    .slice(0, MAX_TRACKED_GENERATION_TOOL_CALLS)
    .map((span) => ({
      type: "function" as const,
      id: args.toolCallIds.get(span.id) ?? span.id,
      function: {
        name: span.name,
        ...((span.metadata as { input?: unknown } | null)?.input !== undefined
          ? { arguments: (span.metadata as { input?: unknown }).input }
          : {}),
      },
    }));

  const hasChoice = config.capturePrompts || toolCalls.length > 0;
  const capturedAssistantText = args.assistantText
    ? redactCapturedString(args.assistantText, {
        truncated: args.assistantTextTruncated === true,
      })
    : "";
  const output = hasChoice
    ? config.capturePrompts
      ? boundAssistantOutput(
          capturedAssistantText,
          toolCalls,
          args.assistantTextTruncated === true,
        )
      : boundAiContent([
          {
            role: "assistant",
            ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
          },
        ])
    : undefined;

  return {
    aiInput: input?.value,
    aiOutputChoices: output?.value,
    aiInputTruncated: input?.truncated,
    aiOutputTruncated: output?.truncated || args.assistantTextTruncated,
  };
}

export async function getObservabilityConfig(): Promise<ObservabilityConfig> {
  const { getAppConfig } = await import("../app-config/store.js");
  const config = getAppConfig().observability;
  const { resolveInferredSentimentConfig } = await import("./sentiment.js");
  return { ...config, ...resolveInferredSentimentConfig(config) };
}

export async function instrumentAgentLoop(opts: {
  runAgentLoop: (loopOpts: {
    engine: any;
    model: string;
    systemPrompt: string;
    tools: any[];
    messages: any[];
    actions: Record<string, any>;
    send: (event: AgentChatEvent) => void;
    signal: AbortSignal;
    onModelInput?: (messages: readonly unknown[]) => void | Promise<void>;
    onModelAttempt?: ModelAttemptObserver;
    onModelAttemptStart?: ModelAttemptStartObserver;
    onModelDispatchStarted?: () => void;
    onUsage?: (usage: AgentLoopUsage) => void;
    onOutcome?: (outcome: AgentLoopOutcome) => void;
    providerOptions?: any;
    runId?: string;
  }) => Promise<AgentLoopUsage>;
  loopOpts: {
    engine: any;
    model: string;
    systemPrompt: string;
    tools: any[];
    messages: any[];
    actions: Record<string, any>;
    send: (event: AgentChatEvent) => void;
    signal: AbortSignal;
    onModelInput?: (messages: readonly unknown[]) => void | Promise<void>;
    onModelAttempt?: ModelAttemptObserver;
    onModelAttemptStart?: ModelAttemptStartObserver;
    onModelDispatchStarted?: () => void;
    onUsage?: (usage: AgentLoopUsage) => void;
    onOutcome?: (outcome: AgentLoopOutcome) => void;
    providerOptions?: any;
    runId?: string;
    historyPrivacyState?: { private: boolean };
  };
  runId: string;
  threadId: string | null;
  /** The agent turn this run serves; omitted from events when unknown. */
  turnId?: string;
  userId: string | null;
  config: ObservabilityConfig;
  spanName?: string;
  metadata?: Record<string, unknown> | null;
  experimentAssignments?: Array<{
    experimentId: string;
    variantId: string;
  }>;
  singularExperimentAssignment?: {
    experimentId: string;
    variantId: string;
  };
  modelSelectionSource?: string;
  delegation?: {
    protocol: "a2a" | "mcp" | "agent-team";
    callerApp?: string;
    taskId?: string;
    parentRunId?: string;
    parentTurnId?: string;
  };
  sentimentInput?: string;
  browserSessionId?: string;
  classifyError?: (error: unknown) =>
    | {
        status?: "success" | "error";
        errorMessage?: string | null;
        metadata?: Record<string, unknown> | null;
      }
    | null
    | undefined;
}): Promise<AgentLoopUsage> {
  const { runAgentLoop, loopOpts, runId, threadId, turnId, userId, config } =
    opts;
  const engineName =
    typeof loopOpts.engine?.name === "string"
      ? loopOpts.engine.name
      : undefined;
  const engineCredentialOwner = getEngineCredentialOwner(loopOpts.engine);
  const engineSupportedModels: readonly string[] | undefined = Array.isArray(
    loopOpts.engine?.supportedModels,
  )
    ? loopOpts.engine.supportedModels
    : undefined;
  const orgId = getRequestOrgId() ?? null;
  const spanName = opts.spanName?.trim() || "agent_run";
  const runStart = Date.now();
  const leaseRenewalDiagnostics = currentLeaseRenewalDiagnostics(runId);
  const parentSpanId = spanId();
  const precedingResponsePromise =
    config.inferredSentimentEnabled && opts.sentimentInput && threadId && userId
      ? import("./store.js")
          .then(({ getLatestTraceSummaryForThread }) =>
            getLatestTraceSummaryForThread(threadId, {
              userId,
              excludeRunId: runId,
            }),
          )
          .catch(() => null)
      : Promise.resolve(null);

  const browserSessionId =
    opts.browserSessionId ?? getRequestContext()?.browserSessionId;
  const singularExperimentAssignment = singleNonHostedAssignment(
    opts.experimentAssignments,
    opts.singularExperimentAssignment,
  );

  const otelRunSpanPromise = startAgentSpan("invoke_agent", {
    "gen_ai.operation.name": "invoke_agent",
    "gen_ai.provider.name": engineName,
    "gen_ai.conversation.id": threadId ?? undefined,
    "gen_ai.request.model": loopOpts.model,
    "agent.run_id": runId,
    "agent.user_id": userId ?? undefined,
    "agent.model_selection_source": opts.modelSelectionSource,
    "agent.experiment_id": singularExperimentAssignment?.experimentId,
    "agent.experiment_variant": singularExperimentAssignment?.variantId,
    "agent.hosted_model_experiment_variant": hostedModelExperimentVariant(
      opts.experimentAssignments,
    ),
  });
  let otelRunSpan: AgentSpan | null = null;

  const spans: TraceSpan[] = [];
  let toolInvocationCounter = 0;
  const pendingTools = new Map<
    number,
    {
      spanId: string;
      callId?: string;
      startMs: number;
      toolName: string;
      input: AgentToolInput;
      otelSpan: AgentSpan | null;
      endResult?: { status: "success" | "error"; errorMessage: string | null };
    }
  >();
  const toolNameToCounters = new Map<string, number[]>();
  const toolCallIdToCounter = new Map<string, number>();
  const generationToolCalls = new Map<number, GenerationToolCall>();
  const assistantTextCapture = createBoundedAssistantText();

  let toolCallCount = 0;
  let successfulTools = 0;
  let failedTools = 0;
  let reportedToolFailures = 0;

  const modelRoundTrips: Array<{
    spanId: string;
    start: number;
    end: number;
    dispatchStarted: boolean;
    usage?: AgentLoopUsage;
    attempt?: ModelAttemptMetrics;
    stopReason?: string;
    errorCode?: string;
    errorMessage?: string | null;
    input?: unknown[];
    assistantText: BoundedAssistantText;
  }> = [];
  let modelDispatchCount = 0;
  let pendingModelInputDispatched = false;
  const modelAttemptTrips = new Map<symbol, number>();
  let activeModelAttemptId: symbol | undefined;
  let pendingModelInputAttemptId: symbol | undefined;
  const privateModelRoundTrips = new Set<number>();
  let privateTurn = loopOpts.historyPrivacyState?.private === true;
  const currentRoundTrip = () => modelRoundTrips[modelRoundTrips.length - 1];
  const inferModelDispatchFromOutput = () => {
    if (pendingModelInputDispatched) return;
    if (pendingModelInputStartedAt === undefined && modelDispatchCount > 0) {
      return;
    }
    modelDispatchCount += 1;
    pendingModelInputDispatched = true;
  };
  let pendingModelInput: unknown[] | undefined;
  let pendingModelInputStartedAt: number | undefined;
  let pendingModelInputOmitted = false;
  type CostCalculator = (
    inputTokens: number,
    outputTokens: number,
    model: string,
    cacheReadTokens?: number,
    cacheWriteTokens?: number,
    cacheWrite1hTokens?: number,
  ) => number;
  let calculateCost: CostCalculator | undefined;
  const calculateUsageCost = (
    callUsage: AgentLoopUsage | undefined,
  ): number | undefined => {
    if (!calculateCost || !callUsage) return undefined;
    try {
      return calculateCost(
        callUsage.inputTokens,
        callUsage.outputTokens,
        callUsage.model,
        callUsage.cacheReadTokens,
        callUsage.cacheWriteTokens,
        callUsage.cacheWrite1hTokens,
      );
    } catch {
      // coercion-ok: cost estimation is enrichment and cannot fail tracing.
      return undefined;
    }
  };
  type OtelModelSpanEndResult = {
    status: "success" | "error";
    errorMessage: string | null;
    errorCode?: string;
    attributes: Record<string, AgentSpanAttributeValue | null | undefined>;
    endTime?: number;
  };
  const pendingOtelModelSpans = new Map<
    number,
    {
      spanPromise: Promise<AgentSpan | null>;
      span: AgentSpan | null;
      endResult?: OtelModelSpanEndResult;
      ended: boolean;
    }
  >();
  const openOtelModelSpans = new Set<AgentSpan>();
  const modelSpansAwaitingFinalError = new Set<number>();
  const modelSpanAttributes = (index: number) => {
    const trip = modelRoundTrips[index];
    const callUsage = trip?.usage;
    return {
      "gen_ai.response.model": callUsage?.model,
      "gen_ai.response.finish_reasons": trip?.stopReason
        ? [trip.stopReason]
        : undefined,
      "gen_ai.usage.input_tokens": callUsage?.inputTokens,
      "gen_ai.usage.output_tokens": callUsage?.outputTokens,
      "gen_ai.usage.cache_read.input_tokens": callUsage?.cacheReadTokens,
      "gen_ai.usage.cache_creation.input_tokens": callUsage?.cacheWriteTokens,
      "llm.call_index": index,
      "llm.cost_cents_x100": calculateUsageCost(callUsage),
    };
  };
  const startOtelModelSpan = (index: number, startTime?: number): void => {
    const entry = {
      spanPromise: Promise.resolve(null) as Promise<AgentSpan | null>,
      span: null as AgentSpan | null,
      endResult: undefined as OtelModelSpanEndResult | undefined,
      ended: false,
    };
    entry.spanPromise = startAgentSpan(
      `chat ${loopOpts.model}`,
      {
        "gen_ai.operation.name": "chat",
        "gen_ai.provider.name": engineName,
        "gen_ai.request.model": loopOpts.model,
        "llm.call_index": index,
      },
      otelRunSpan,
      startTime,
    );
    pendingOtelModelSpans.set(index, entry);
    void entry.spanPromise.then((span) => {
      if (!span || entry.ended) return;
      if (entry.endResult) {
        entry.ended = true;
        endRunTelemetrySpan(span, entry.endResult);
      } else {
        entry.span = span;
        openOtelModelSpans.add(span);
      }
    });
  };
  const finishOtelModelSpan = (
    index: number,
    result: OtelModelSpanEndResult,
  ): void => {
    const entry = pendingOtelModelSpans.get(index);
    if (!entry || entry.ended) return;
    const safeResult = {
      ...result,
      errorMessage:
        result.errorMessage === null
          ? null
          : redactCapturedString(result.errorMessage),
    };
    entry.endResult = safeResult;
    if (!entry.span) return;
    entry.ended = true;
    openOtelModelSpans.delete(entry.span);
    endRunTelemetrySpan(entry.span, safeResult);
  };
  const recordPreStreamModelFailure = (
    start: number,
    end: number,
    input: unknown[] | undefined,
    errorMessage: string,
  ): void => {
    const tripIndex = modelRoundTrips.length;
    if (privateTurn) privateModelRoundTrips.add(tripIndex);
    modelRoundTrips.push({
      spanId: spanId(),
      start,
      end,
      dispatchStarted: true,
      stopReason: "error",
      errorMessage,
      ...(input !== undefined ? { input } : {}),
      assistantText: createBoundedAssistantText(),
    });
    startOtelModelSpan(tripIndex, start);
    finishOtelModelSpan(tripIndex, {
      status: "error",
      errorMessage,
      attributes: modelSpanAttributes(tripIndex),
      endTime: end,
    });
  };
  const finishAwaitingOtelModelSpans = (
    finalErrorMessage: string | null = null,
    markUnresolvedFailed = false,
    finalErrorCode?: string,
  ): void => {
    for (const tripIndex of modelSpansAwaitingFinalError) {
      const trip = modelRoundTrips[tripIndex];
      const modelCallFailed =
        trip?.stopReason === "error" ||
        markUnresolvedFailed ||
        (finalErrorMessage !== null &&
          runStatus === "error" &&
          reportedToolFailures === 0 &&
          pendingTools.size === 0);
      const modelErrorMessage = modelCallFailed
        ? (trip?.errorMessage ??
          finalErrorMessage ??
          "Model stream ended before completion.")
        : null;
      if (trip && modelCallFailed) {
        trip.stopReason = "error";
        trip.errorMessage ??= modelErrorMessage;
      }
      finishOtelModelSpan(tripIndex, {
        status: modelCallFailed ? "error" : "success",
        errorMessage: modelErrorMessage,
        errorCode: trip?.errorCode ?? finalErrorCode,
        attributes: modelSpanAttributes(tripIndex),
        endTime: modelRoundTrips[tripIndex]?.end,
      });
    }
    modelSpansAwaitingFinalError.clear();
  };
  const modelStreamIntervals: TimeInterval[] = [];
  let modelStreamOpenedAt: number | null = null;
  const toolSpanRoundTrip = new Map<string, number>();
  const toolCounterRoundTrip = new Map<number, number>();
  const toolSpanErrorClass = new Map<string, string>();
  const toolSpanTracking = new Map<string, ToolCallTracking>();
  const toolSpanCallId = new Map<string, string>();

  const openOtelToolSpans = new Set<AgentSpan>();
  let usage: AgentLoopUsage | undefined;
  let runStatus: "success" | "error" = "success";
  let errorMessage: string | null = null;
  let errorCode: string | undefined;
  let runMetadata: Record<string, unknown> | null = opts.metadata ?? null;
  let terminalOutcome: AgentLoopOutcome | undefined;
  let errorHttpStatus: number | undefined;
  let cutOffReason: string | null = null;

  const instrumentedOutcome = (outcome: AgentLoopOutcome): void => {
    const safeOutcome: AgentLoopOutcome = !privateTurn
      ? outcome
      : outcome.state === "completed"
        ? outcome
        : outcome.state === "canceled"
          ? { state: "canceled", message: "Private content omitted" }
          : outcome.state === "input_required"
            ? {
                state: "input_required",
                code: "private_content_omitted",
                message: "Private content omitted",
              }
            : {
                state: "failed",
                code: "private_content_omitted",
                retryable: false,
                message: "Private content omitted",
              };
    terminalOutcome = safeOutcome;
    if (outcome.state === "completed" || outcome.state === "input_required") {
      // A stop that waits on the user is a pause, not a failure; `paused` is
      // derived from the outcome at finalization. An error event that arrives
      // after it still flips the run to error.
      runStatus = "success";
      errorMessage = null;
    } else {
      runStatus = "error";
      errorMessage = privateTurn
        ? "Private content omitted"
        : redactCapturedError(
            outcome.state === "canceled"
              ? (outcome.message ?? "Agent run was canceled.")
              : outcome.message,
          );
    }
    runMetadata = {
      ...(runMetadata ?? {}),
      terminal_state: outcome.state,
      ...(!privateTurn && "code" in outcome
        ? { terminal_code: outcome.code }
        : {}),
      ...(!privateTurn && outcome.state === "input_required"
        ? { terminal_message: redactCapturedError(outcome.message) }
        : {}),
      ...(!privateTurn && outcome.state === "failed"
        ? { terminal_retryable: outcome.retryable }
        : {}),
    };
    try {
      loopOpts.onOutcome?.(safeOutcome);
    } catch {
      // Observability adapters cannot alter the agent run.
    }
  };

  const instrumentedSend = (event: AgentChatEvent): void => {
    try {
      if (event.type === "text" || event.type === "tool_start") {
        inferModelDispatchFromOutput();
      }
      const omitEventContent =
        privateTurn || event.omitFromPersistedHistory === true;
      if (omitEventContent) {
        const currentIndex = modelRoundTrips.length - 1;
        if (currentIndex >= 0) privateModelRoundTrips.add(currentIndex);
        privateTurn = true;
        if (
          shouldOmitChatEventFromHistory(event, true) &&
          event.omitFromPersistedHistory !== true
        ) {
          event = { ...event, omitFromPersistedHistory: true };
        }
      }
      if (config.capturePrompts && event.type === "text" && !omitEventContent) {
        appendBoundedAssistantText(assistantTextCapture, event.text);
        const roundTrip = currentRoundTrip();
        if (roundTrip) {
          appendBoundedAssistantText(roundTrip.assistantText, event.text);
        }
      }
      if (event.type === "clear" || event.type === "done") {
        finishAwaitingOtelModelSpans(null, event.type === "clear");
        runStatus = "success";
        errorMessage = null;
        errorCode = undefined;
        cutOffReason = null;
      } else if (event.type === "auto_continue") {
        const reason = event.reason || "auto_continue";
        const expected = EXPECTED_CONTINUATION_REASONS.has(reason);
        cutOffReason =
          privateTurn && !expected ? "private_content_omitted" : reason;
        if (!expected) {
          runStatus = "error";
          errorMessage = privateTurn
            ? "Private content omitted"
            : redactCapturedError(
                `Agent run was cut off before finishing (${reason}).`,
              );
        }
      } else if (event.type === "error") {
        runStatus = "error";
        errorMessage = omitEventContent
          ? "Private content omitted"
          : redactCapturedError(event.error);
        errorCode = omitEventContent ? undefined : event.errorCode;
      } else if (event.type === "tripwire") {
        runStatus = "error";
        errorMessage = omitEventContent
          ? "Private content omitted"
          : redactCapturedError(event.reason);
      } else if (event.type === "loop_limit") {
        runStatus = "error";
        errorMessage = "Agent stopped at the loop limit";
      } else if (event.type === "missing_api_key") {
        runStatus = "error";
        errorMessage = "Missing API key";
      }
      if (event.type === "model_stream") {
        if (event.status === "start") {
          finishAwaitingOtelModelSpans(null, true);
          if (modelStreamOpenedAt === null) {
            modelStreamOpenedAt = Date.now();
            const tripIndex = modelRoundTrips.length;
            if (activeModelAttemptId)
              modelAttemptTrips.set(activeModelAttemptId, tripIndex);
            modelRoundTrips.push({
              spanId: spanId(),
              start: modelStreamOpenedAt,
              end: modelStreamOpenedAt,
              dispatchStarted: true,
              ...(pendingModelInput ? { input: pendingModelInput } : {}),
              assistantText: createBoundedAssistantText(),
            });
            if (!pendingModelInputDispatched) modelDispatchCount += 1;
            pendingModelInput = undefined;
            pendingModelInputStartedAt = undefined;
            pendingModelInputDispatched = true;
            const currentIndex = modelRoundTrips.length - 1;
            if (pendingModelInputOmitted) {
              privateModelRoundTrips.add(currentIndex);
            }
            pendingModelInputOmitted = false;
            startOtelModelSpan(tripIndex);
          }
        } else if (modelStreamOpenedAt !== null) {
          const end = Date.now();
          modelStreamIntervals.push({ start: modelStreamOpenedAt, end });
          const tripIndex = modelRoundTrips.length - 1;
          const trip = currentRoundTrip();
          if (trip) {
            trip.end = end;
            if (event.reason) trip.stopReason = event.reason;
            if (event.errorCode && !omitEventContent) {
              trip.errorCode = event.errorCode;
            }
          }
          if (event.reason === undefined || event.reason === "error") {
            modelSpansAwaitingFinalError.add(tripIndex);
          }
          modelStreamOpenedAt = null;
          pendingModelInputDispatched = false;
        }
      }

      if (event.type === "tool_start") {
        const counter = toolInvocationCounter++;
        const sid = spanId();
        if (modelRoundTrips.length > 0) {
          toolSpanRoundTrip.set(sid, modelRoundTrips.length - 1);
          toolCounterRoundTrip.set(counter, modelRoundTrips.length - 1);
        }
        const entry: {
          spanId: string;
          callId?: string;
          startMs: number;
          toolName: string;
          input: AgentToolInput;
          otelSpan: AgentSpan | null;
          endResult?: {
            status: "success" | "error";
            errorMessage: string | null;
          };
        } = {
          spanId: sid,
          ...(event.id ? { callId: event.id } : {}),
          startMs: Date.now(),
          toolName: event.tool,
          input: event.omitFromPersistedHistory === true ? {} : event.input,
          otelSpan: null,
        };
        pendingTools.set(counter, entry);
        if (event.id) toolCallIdToCounter.set(event.id, counter);
        void startAgentSpan(
          `execute_tool ${event.tool}`,
          {
            "gen_ai.operation.name": "execute_tool",
            "gen_ai.tool.name": event.tool,
            "gen_ai.tool.call.id": event.id,
          },
          otelRunSpan,
        ).then((span) => {
          if (!span) return;
          if (entry.endResult) {
            endToolTelemetrySpan(span, {
              status: entry.endResult.status,
              errorMessage: entry.endResult.errorMessage,
            });
          } else {
            entry.otelSpan = span;
            openOtelToolSpans.add(span);
          }
        });
        const queue = toolNameToCounters.get(event.tool);
        if (queue) queue.push(counter);
        else toolNameToCounters.set(event.tool, [counter]);
      } else if (event.type === "tool_done") {
        const queue = toolNameToCounters.get(event.tool);
        const counterFromId = event.id
          ? toolCallIdToCounter.get(event.id)
          : undefined;
        const legacyQueueIndex =
          event.id && counterFromId === undefined && queue
            ? queue.findIndex(
                (candidate) => !pendingTools.get(candidate)?.callId,
              )
            : -1;
        const counter =
          counterFromId ??
          (event.id
            ? legacyQueueIndex >= 0
              ? queue?.[legacyQueueIndex]
              : undefined
            : queue?.shift());
        const pending =
          counter !== undefined ? pendingTools.get(counter) : undefined;
        if (counter !== undefined) {
          pendingTools.delete(counter);
          if (pending?.callId) toolCallIdToCounter.delete(pending.callId);
          if ((counterFromId !== undefined || legacyQueueIndex >= 0) && queue) {
            const queueIndex = queue.indexOf(counter);
            if (queueIndex >= 0) queue.splice(queueIndex, 1);
          }
          if (queue && queue.length === 0)
            toolNameToCounters.delete(event.tool);
        }
        toolCallCount++;

        const finishedAt = Date.now();

        const explicitError = event.isError === true;
        const isError = isToolDoneFailure(event);
        if (isError) {
          failedTools++;
          reportedToolFailures++;
        } else successfulTools++;

        // Local spans keep the error text; tracking keeps only its class.
        const toolErrorMessage =
          isError &&
          config.captureToolResults &&
          event.omitFromPersistedHistory !== true
            ? sanitizeToolErrorMessage(event.result)
            : null;
        const persistedErrorMessage = isError
          ? event.omitFromPersistedHistory === true
            ? null
            : (toolErrorMessage ?? toolErrorSignature(event.result))
          : null;

        const tracking = toolCallTracking(event, isError);
        if (privateTurn) delete tracking.invalid_paths;
        if (
          counter !== undefined &&
          counter < MAX_TRACKED_GENERATION_TOOL_CALLS &&
          pending
        ) {
          generationToolCalls.set(counter, {
            name: pending.toolName,
            started_offset_ms: Math.max(0, pending.startMs - runStart),
            duration_ms: Math.max(0, finishedAt - pending.startMs),
            status: isError ? "error" : "success",
            ...tracking,
          });
        }

        recordAgentToolCall({
          toolName: event.tool,
          errorType: !isError
            ? undefined
            : explicitError
              ? "tool_error"
              : "legacy_inferred_error",
        });

        const otelEndResult = {
          status: (isError ? "error" : "success") as "success" | "error",
          errorMessage: toolErrorMessage,
        };
        if (pending?.otelSpan) {
          openOtelToolSpans.delete(pending.otelSpan);
          endToolTelemetrySpan(pending.otelSpan, {
            status: otelEndResult.status,
            errorMessage: otelEndResult.errorMessage,
            attributes: { "gen_ai.tool.name": event.tool },
          });
        } else if (pending) {
          pending.endResult = otelEndResult;
        }

        const spanMetadataFields: Record<string, unknown> = {};
        if (
          config.captureToolArgs &&
          pending &&
          event.omitFromPersistedHistory !== true
        ) {
          spanMetadataFields.input = redactSensitiveFields(pending.input);
        }
        if (
          !isError &&
          config.captureToolResults &&
          event.omitFromPersistedHistory !== true &&
          typeof event.result === "string"
        ) {
          spanMetadataFields.output = sanitizeToolErrorMessage(event.result);
        }
        if (isError) {
          spanMetadataFields[TOOL_ERROR_DETAIL_METADATA_KEY] =
            config.captureToolResults ? "full" : "signature";
        }
        const spanMetadata = Object.keys(spanMetadataFields).length
          ? spanMetadataFields
          : null;

        const toolSpanId = pending?.spanId ?? spanId();
        const modelCallId = pending?.callId ?? event.id;
        if (modelCallId) toolSpanCallId.set(toolSpanId, modelCallId);
        if (isError) {
          toolSpanErrorClass.set(
            toolSpanId,
            explicitError ? "tool_error" : "legacy_inferred_error",
          );
        }
        toolSpanTracking.set(toolSpanId, tracking);
        const span: TraceSpan = {
          id: toolSpanId,
          runId,
          threadId,
          userId,
          parentSpanId,
          spanType: "tool_call",
          name: event.tool,
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          costCentsX100: 0,
          durationMs: pending ? Math.max(0, finishedAt - pending.startMs) : 0,
          status: isError ? "error" : "success",
          errorMessage: persistedErrorMessage,
          metadata: spanMetadata,
          createdAt: pending?.startMs ?? finishedAt,
        };
        spans.push(span);
      }
    } catch {}

    loopOpts.send(event);
  };

  const requestMessages = Array.isArray(loopOpts.messages)
    ? [...loopOpts.messages]
    : loopOpts.messages;

  try {
    otelRunSpan = await otelRunSpanPromise;
    usage = await withAgentSpanContext(otelRunSpan, () =>
      runAgentLoop({
        ...loopOpts,
        runId,
        send: instrumentedSend,
        onOutcome: instrumentedOutcome,
        onModelInput: (messages: readonly unknown[]) => {
          const attemptStartedAt = Date.now();
          if (
            pendingModelInputStartedAt !== undefined &&
            pendingModelInputDispatched
          ) {
            recordPreStreamModelFailure(
              pendingModelInputStartedAt,
              attemptStartedAt,
              pendingModelInput,
              "Model attempt failed before streaming and was retried.",
            );
          }
          const capturedMessages =
            config.capturePrompts && !privateTurn
              ? prepareCapturedModelInput(messages)
              : undefined;
          pendingModelInput = Array.isArray(capturedMessages)
            ? capturedMessages
            : undefined;
          pendingModelInputOmitted = privateTurn;
          pendingModelInputStartedAt = attemptStartedAt;
          pendingModelInputDispatched = false;
          pendingModelInputAttemptId = activeModelAttemptId;
          return loopOpts.onModelInput?.(messages);
        },
        onModelAttemptStart: (id) => {
          activeModelAttemptId = id;
          return loopOpts.onModelAttemptStart?.(id);
        },
        onModelAttempt: (attempt, id) => {
          let tripIndex = modelAttemptTrips.get(id);
          if (
            tripIndex === undefined &&
            pendingModelInputAttemptId === id &&
            pendingModelInputStartedAt !== undefined &&
            pendingModelInputDispatched
          ) {
            tripIndex = modelRoundTrips.length;
            modelAttemptTrips.set(id, tripIndex);
            recordPreStreamModelFailure(
              attempt.startedAtMs,
              attempt.endedAtMs,
              pendingModelInput,
              "Model attempt failed before streaming.",
            );
            pendingModelInputStartedAt = undefined;
            pendingModelInputDispatched = false;
            pendingModelInput = undefined;
          }
          const trip =
            tripIndex === undefined ? undefined : modelRoundTrips[tripIndex];
          if (trip) trip.attempt = attempt;
          if (activeModelAttemptId === id) activeModelAttemptId = undefined;
          return loopOpts.onModelAttempt?.(attempt, id);
        },
        onModelDispatchStarted: () => {
          modelDispatchCount += 1;
          pendingModelInputDispatched = true;
          try {
            loopOpts.onModelDispatchStarted?.();
          } catch {
            // coercion-ok: telemetry observers cannot change model dispatch.
            // A telemetry observer cannot alter whether a model request runs.
          }
        },
        onUsage: (callUsage: AgentLoopUsage) => {
          inferModelDispatchFromOutput();
          const trip = currentRoundTrip();
          if (trip) trip.usage = callUsage;
          loopOpts.onUsage?.(callUsage);
        },
      }),
    );
  } catch (err: any) {
    if (err instanceof IncompleteAgentRunError) usage = err.usage;
    const classification = opts.classifyError?.(err) ?? null;
    runStatus = classification?.status ?? "error";
    errorMessage = privateTurn
      ? "Private content omitted"
      : redactCapturedError(
          classification?.errorMessage === undefined
            ? (err?.message ?? String(err))
            : classification.errorMessage,
        );
    errorHttpStatus = httpStatusFromError(err);
    errorCode =
      !privateTurn && typeof err?.errorCode === "string"
        ? err.errorCode
        : undefined;
    const errorMetadata = classification?.metadata ?? null;
    runMetadata =
      !privateTurn && (runMetadata || errorMetadata)
        ? { ...(runMetadata ?? {}), ...(errorMetadata ?? {}) }
        : null;
    throw err;
  } finally {
    try {
      const runEnd = Date.now();
      modelDispatchCount = Math.max(
        modelDispatchCount,
        usage?.llmCalls ?? (usage?.usageReported === true ? 1 : 0),
      );
      const totalDurationMs = runEnd - runStart;

      const failedInsideModelCall = modelStreamOpenedAt !== null;
      const interruptedModelRoundTrip =
        modelStreamOpenedAt !== null && modelRoundTrips.length > 0
          ? modelRoundTrips.length - 1
          : null;
      if (modelStreamOpenedAt !== null) {
        modelStreamIntervals.push({ start: modelStreamOpenedAt, end: runEnd });
        const trip = currentRoundTrip();
        if (trip) {
          trip.end = runEnd;
          trip.stopReason ??= "error";
          trip.errorMessage ??=
            errorMessage ?? "Model stream interrupted before completion.";
        }
        modelStreamOpenedAt = null;
      }
      finishAwaitingOtelModelSpans(errorMessage);
      const pendingModelCallFailed =
        runStatus === "error" &&
        pendingModelInputStartedAt !== undefined &&
        pendingModelInputDispatched;
      if (pendingModelCallFailed) {
        recordPreStreamModelFailure(
          pendingModelInputStartedAt!,
          runEnd,
          pendingModelInput,
          errorMessage ?? "Model attempt failed before streaming.",
        );
        pendingModelInput = undefined;
        pendingModelInputStartedAt = undefined;
        pendingModelInputDispatched = false;
      }
      const measuredModelDurationMs = modelStreamIntervals.length
        ? coveredDurationMs(modelStreamIntervals)
        : undefined;

      if (pendingTools.size > 0) {
        if (runStatus === "success") {
          runStatus = "error";
          errorMessage ??= "Agent run ended with interrupted tool calls";
        }
        for (const [counter, pending] of pendingTools) {
          toolCallCount += 1;
          failedTools += 1;
          const interruptedMessage = "Tool call interrupted before completion";
          const capturedInterruptedMessage = config.captureToolResults
            ? interruptedMessage
            : null;
          toolSpanErrorClass.set(pending.spanId, "interrupted");
          const interruptedTracking: ToolCallTracking = {
            error_class: "interrupted",
            outcome: "unknown",
          };
          toolSpanTracking.set(pending.spanId, interruptedTracking);
          recordAgentToolCall({
            toolName: pending.toolName,
            errorType: "interrupted",
          });
          if (counter < MAX_TRACKED_GENERATION_TOOL_CALLS) {
            generationToolCalls.set(counter, {
              name: pending.toolName,
              started_offset_ms: Math.max(0, pending.startMs - runStart),
              duration_ms: Math.max(0, runEnd - pending.startMs),
              status: "error",
              ...interruptedTracking,
            });
          }
          if (pending.otelSpan) {
            openOtelToolSpans.delete(pending.otelSpan);
            endToolTelemetrySpan(pending.otelSpan, {
              status: "error",
              errorMessage: capturedInterruptedMessage,
              attributes: { "gen_ai.tool.name": pending.toolName },
            });
          } else {
            pending.endResult = {
              status: "error",
              errorMessage: capturedInterruptedMessage,
            };
          }
          const interruptedMetadata: Record<string, unknown> = {
            [TOOL_ERROR_DETAIL_METADATA_KEY]: "full",
          };
          if (config.captureToolArgs && !privateTurn) {
            interruptedMetadata.input = redactSensitiveFields(pending.input);
          }
          spans.push({
            id: pending.spanId,
            runId,
            threadId,
            userId,
            parentSpanId,
            spanType: "tool_call",
            name: pending.toolName,
            inputTokens: 0,
            outputTokens: 0,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            costCentsX100: 0,
            durationMs: Math.max(0, runEnd - pending.startMs),
            status: "error",
            errorMessage: interruptedMessage,
            metadata: interruptedMetadata,
            createdAt: pending.startMs,
          });
        }
        pendingTools.clear();
        toolNameToCounters.clear();
        toolCallIdToCounter.clear();
      }

      let costCentsX100 = 0;
      let costUnavailable = false;
      try {
        const pricing = await import("../usage/store.js");
        calculateCost = pricing.calculateCost;
        if (usage?.unpricedCalls) {
          costCentsX100 = usage.estimatedCostCentsX100 ?? 0;
          costUnavailable = true;
        } else if (usage) {
          if (usage.estimatedCostCentsX100 != null) {
            costCentsX100 = usage.estimatedCostCentsX100;
          } else if (pricing.hasRequestSizePricing(usage.model)) {
            costUnavailable = true;
          } else {
            costCentsX100 = calculateCost(
              usage.inputTokens,
              usage.outputTokens,
              usage.model,
              usage.cacheReadTokens,
              usage.cacheWriteTokens,
              usage.cacheWrite1hTokens,
            );
          }
        }
      } catch {
        costUnavailable = true;
      }

      // A cut-off run never reaches the loop's outcome classification, so stand in
      // for it here rather than reporting no terminal state at all. `failed` +
      // `retryable` is the honest encoding available in `AgentLoopOutcome`: the
      // turn did not finish, and the continuation machinery is expected to
      // recover it. A real reported outcome always wins.
      const effectiveTerminalOutcome: AgentLoopOutcome | undefined =
        terminalOutcome ??
        (cutOffReason && !EXPECTED_CONTINUATION_REASONS.has(cutOffReason)
          ? {
              state: "failed",
              code: cutOffReason,
              retryable: true,
              message: `Agent run was cut off before finishing (${String(cutOffReason)}).`,
            }
          : undefined);

      const collectedToolSpans = spans.filter(
        (s) => s.spanType === "tool_call",
      );
      const emittedToolSpans = (
        config.captureLlmSpans ? collectedToolSpans : []
      ).slice(0, MAX_AI_SPANS_PER_RUN);
      const droppedToolSpans =
        (config.captureLlmSpans ? collectedToolSpans.length : 0) -
        emittedToolSpans.length;

      const runFirstTokenMs =
        usage?.firstEngineEventAtMs !== undefined
          ? Math.max(0, usage.firstEngineEventAtMs - runStart)
          : undefined;

      const modelCallFailed =
        failedInsideModelCall ||
        pendingModelCallFailed ||
        (modelDispatchCount > 0 &&
          modelRoundTrips.length === 0 &&
          cutOffReason === null &&
          reportedToolFailures === 0);

      let llmCallCount = 0;
      if (usage || runStatus === "error") {
        llmCallCount = usage?.llmCalls ?? modelDispatchCount;
        const runUsage = usage ?? {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: loopOpts.model,
        };
        // The engine never reported a `usage` event for this run (killed for
        // silence before any provider response, or the loop threw before
        // returning). `runUsage`'s token fields are placeholder zeros in that
        // case, not measured values — the tracking events below must omit them
        // rather than report a fabricated 0.
        const usageReported = usage?.usageReported === true;
        const derivedLlmDurationMs =
          measuredModelDurationMs ??
          Math.max(
            0,
            totalDurationMs -
              coveredDurationMs(spanIntervals(emittedToolSpans)),
          );

        const dispatchedRoundTrips = modelRoundTrips
          .map((trip, index) => ({ trip, index }))
          .filter(({ trip }) => trip.dispatchStarted);
        const generations =
          dispatchedRoundTrips.length > 0
            ? dispatchedRoundTrips.map(({ trip, index }, generationIndex) => {
                const omitContent =
                  privateModelRoundTrips.has(index) ||
                  (privateTurn &&
                    generationIndex === dispatchedRoundTrips.length - 1);
                return {
                  spanId: trip.spanId,
                  model:
                    trip.attempt?.model ?? trip.usage?.model ?? runUsage.model,
                  attempt: omitContent ? undefined : trip.attempt,
                  createdAt: trip.start,
                  endedAt: trip.end,
                  latencyMs: Math.max(0, trip.end - trip.start),
                  callUsage: trip.usage,
                  stopReason: trip.stopReason,
                  errorMessage: omitContent ? null : trip.errorMessage,
                  tokensKnown: trip.usage !== undefined,
                  input: omitContent ? undefined : trip.input,
                  assistantText: omitContent
                    ? ""
                    : trip.assistantText.parts.join(""),
                  assistantTextTruncated: omitContent
                    ? false
                    : trip.assistantText.truncated,
                  toolSpans: omitContent
                    ? []
                    : collectedToolSpans.filter(
                        (span) => toolSpanRoundTrip.get(span.id) === index,
                      ),
                  toolDetails: omitContent
                    ? []
                    : [...generationToolCalls.entries()]
                        .filter(
                          ([counter]) =>
                            toolCounterRoundTrip.get(counter) === index,
                        )
                        .sort(([a], [b]) => a - b)
                        .map(([, detail]) => detail),
                  privateContentOmitted: omitContent,
                  isFirst: generationIndex === 0,
                  isLast: generationIndex === dispatchedRoundTrips.length - 1,
                };
              })
            : modelDispatchCount > 0
              ? [
                  {
                    spanId: spanId(),
                    model: runUsage.model,
                    attempt: undefined,
                    createdAt: runStart,
                    endedAt: runStart + derivedLlmDurationMs,
                    latencyMs: derivedLlmDurationMs,
                    callUsage: usage,
                    stopReason: undefined as string | undefined,
                    tokensKnown: usageReported,
                    input: privateTurn
                      ? undefined
                      : (pendingModelInput ??
                        (config.capturePrompts
                          ? prepareCapturedModelInput(requestMessages)
                          : requestMessages)),
                    assistantText: privateTurn
                      ? ""
                      : assistantTextCapture.parts.join(""),
                    assistantTextTruncated: privateTurn
                      ? false
                      : assistantTextCapture.truncated,
                    errorMessage: undefined,
                    toolSpans: privateTurn ? [] : collectedToolSpans,
                    toolDetails: privateTurn
                      ? []
                      : [...generationToolCalls.entries()]
                          .sort(([a], [b]) => a - b)
                          .map(([, detail]) => detail),
                    privateContentOmitted: privateTurn,
                    isFirst: true,
                    isLast: true,
                  },
                ]
              : [];

        for (const generation of generations) {
          const callUsage = generation.callUsage;
          let callCostCentsX100: number | undefined;
          if (calculateCost && callUsage && generation.tokensKnown) {
            try {
              callCostCentsX100 = calculateCost(
                callUsage.inputTokens,
                callUsage.outputTokens,
                callUsage.model,
                callUsage.cacheReadTokens,
                callUsage.cacheWriteTokens,
                callUsage.cacheWrite1hTokens,
              );
            } catch {
              // coercion-ok: the undefined cost is persisted as costUnavailable on the span.
            }
          }
          const generationStatus =
            generation.stopReason === "error" ||
            (generation.isLast && runStatus === "error" && modelCallFailed)
              ? "error"
              : "success";
          const generationError =
            generationStatus === "error"
              ? (generation.errorMessage ?? errorMessage)
              : null;
          const capturedGenerationError =
            generationError === null
              ? null
              : redactCapturedString(generationError);
          const assistantTextIncomplete =
            (modelRoundTrips.length > 0 && !generation.stopReason) ||
            generation.stopReason === "max_tokens" ||
            (generationStatus === "error" &&
              generation.assistantText.length > 0);
          const generationContent = generation.privateContentOmitted
            ? {}
            : buildGenerationContent({
                config,
                messages: generation.input,
                assistantText: generation.assistantText,
                assistantTextTruncated:
                  generation.assistantTextTruncated || assistantTextIncomplete,
                toolSpans: generation.toolSpans,
                toolCallIds: toolSpanCallId,
              });
          const capturedContent = config.capturePrompts
            ? {
                ...(generationContent.aiInput !== undefined
                  ? { input: generationContent.aiInput }
                  : {}),
                ...(generationContent.aiOutputChoices !== undefined
                  ? { output: generationContent.aiOutputChoices }
                  : {}),
                ...(generationContent.aiInputTruncated
                  ? { input_truncated: true }
                  : {}),
                ...(generationContent.aiOutputTruncated
                  ? { output_truncated: true }
                  : {}),
              }
            : null;
          const generationMetadata = {
            ...capturedContent,
            ...(generation.attempt ? { modelAttempt: generation.attempt } : {}),
          };

          spans.push({
            id: generation.spanId,
            runId,
            threadId,
            userId,
            parentSpanId,
            spanType: "llm_call",
            name: generation.model,
            inputTokens: callUsage?.inputTokens ?? 0,
            outputTokens: callUsage?.outputTokens ?? 0,
            cacheReadTokens: callUsage?.cacheReadTokens ?? 0,
            cacheWriteTokens: callUsage?.cacheWriteTokens ?? 0,
            cacheWrite1hTokens: callUsage?.cacheWrite1hTokens ?? 0,
            costCentsX100: callCostCentsX100 ?? 0,
            ...(callCostCentsX100 === undefined
              ? { costUnavailable: true }
              : {}),
            durationMs: generation.latencyMs,
            status: generationStatus,
            errorMessage: capturedGenerationError,
            metadata:
              Object.keys(generationMetadata).length > 0
                ? generationMetadata
                : null,
            createdAt: generation.createdAt,
            endedAt: generation.endedAt,
          });

          emitLlmGenerationTrackingEvent({
            runId,
            threadId,
            turnId,
            userId,
            parentSpanId,
            llmSpanId: generation.spanId,
            engineName,
            model: generation.model,
            inputTokens: generation.tokensKnown
              ? callUsage?.inputTokens
              : undefined,
            outputTokens: generation.tokensKnown
              ? callUsage?.outputTokens
              : undefined,
            cacheReadTokens: generation.tokensKnown
              ? callUsage?.cacheReadTokens
              : undefined,
            cacheWriteTokens: generation.tokensKnown
              ? callUsage?.cacheWriteTokens
              : undefined,
            costCentsX100: callCostCentsX100,
            durationMs: generation.latencyMs,
            llmDurationMs: generation.latencyMs,
            llmDurationMeasured: measuredModelDurationMs !== undefined,
            stopReason: generation.stopReason,
            llmCallCount: modelRoundTrips.length > 0 ? 1 : llmCallCount,
            firstTokenMs: generation.isFirst ? runFirstTokenMs : undefined,
            status: generationStatus,
            errorMessage: capturedGenerationError,
            httpStatus:
              generationStatus === "error" ? errorHttpStatus : HTTP_STATUS_OK,
            errorCode: generationStatus === "error" ? errorCode : undefined,
            toolCalls: generation.toolSpans.length,
            successfulTools: generation.toolSpans.filter(
              (span) => span.status === "success",
            ).length,
            failedTools: generation.toolSpans.filter(
              (span) => span.status === "error",
            ).length,
            tools: generation.toolDetails,
            toolsTruncated:
              toolInvocationCounter > MAX_TRACKED_GENERATION_TOOL_CALLS,
            terminalOutcome:
              generationStatus === "error"
                ? effectiveTerminalOutcome
                : undefined,
            delegation: opts.delegation,
            createdAt: generation.createdAt,
            endedAt: generation.endedAt,
            experimentAssignments: opts.experimentAssignments,
            singularExperimentAssignment: opts.singularExperimentAssignment,
            modelSelectionSource: opts.modelSelectionSource,
            browserSessionId,
            ...generationContent,
          });
        }
      }

      const runPaused =
        runStatus !== "error" &&
        effectiveTerminalOutcome?.state === "input_required";
      const leaseRenewals = privateTurn
        ? undefined
        : leaseRenewalDiagnostics?.snapshot();
      const parentSpan: TraceSpan = {
        id: parentSpanId,
        runId,
        threadId,
        userId,
        parentSpanId: null,
        spanType: "agent_run",
        name: spanName,
        inputTokens: usage?.inputTokens ?? 0,
        outputTokens: usage?.outputTokens ?? 0,
        cacheReadTokens: usage?.cacheReadTokens ?? 0,
        cacheWriteTokens: usage?.cacheWriteTokens ?? 0,
        costCentsX100,
        ...(costUnavailable ? { costUnavailable: true } : {}),
        durationMs: totalDurationMs,
        status: runPaused ? "paused" : runStatus,
        errorMessage: redactCapturedError(errorMessage),
        metadata: leaseRenewals
          ? { ...runMetadata, leaseRenewals }
          : runMetadata,
        createdAt: runStart,
      };
      spans.push(parentSpan);

      try {
        const aiError =
          runStatus === "error"
            ? toAiErrorDetail(errorMessage, {
                state: effectiveTerminalOutcome?.state,
                code:
                  effectiveTerminalOutcome?.state === "failed" ||
                  effectiveTerminalOutcome?.state === "input_required"
                    ? effectiveTerminalOutcome.code
                    : errorCode,
                retryable:
                  effectiveTerminalOutcome?.state === "failed"
                    ? effectiveTerminalOutcome.retryable
                    : undefined,
              })
            : undefined;
        const provider = llmProviderFromEngine(
          typeof loopOpts.engine?.name === "string"
            ? loopOpts.engine.name
            : undefined,
          usage?.model ?? loopOpts.model,
        );

        emitAiTraceEvent({
          runId,
          threadId,
          userId,
          spanName,
          model: usage?.model ?? loopOpts.model,
          provider,
          durationMs: totalDurationMs,
          isError: runStatus === "error",
          error: aiError,
          errorType:
            runStatus === "error"
              ? (cutOffReason ??
                (effectiveTerminalOutcome?.state === "failed" ||
                effectiveTerminalOutcome?.state === "input_required"
                  ? effectiveTerminalOutcome.code
                  : undefined) ??
                effectiveTerminalOutcome?.state)
              : undefined,
          inputTokens: usage?.usageReported ? usage.inputTokens : undefined,
          outputTokens: usage?.usageReported ? usage.outputTokens : undefined,
          costUsd:
            usage?.usageReported && !costUnavailable
              ? costUsdFromCenticents(costCentsX100)
              : undefined,
          createdAt: runStart,
          browserSessionId,
          extraProperties: {
            ...trackingIdentityProperties(),
            ...llmConnectionTrackingProperties(
              typeof loopOpts.engine?.name === "string"
                ? {
                    configured: true,
                    engine: loopOpts.engine.name,
                    model: usage?.model ?? loopOpts.model,
                    source:
                      getEngineLlmConnectionSource(loopOpts.engine) ??
                      "unknown",
                  }
                : null,
            ),
            source: "agent_observability",
            run_id: runId,
            thread_id: threadId,
            turn_id: turnId,
            llm_calls: llmCallCount,
            follow_up_ms: usage?.followUpMs,
            follow_up_input_tokens: usage?.followUpInputTokens,
            receipt_unverified_count: usage?.receiptUnverifiedCount,
            receipt_changed_false_count: usage?.receiptChangedFalseCount,
            tool_calls: toolCallCount,
            successful_tools: successfulTools,
            failed_tools: failedTools,
            time_to_first_token_ms: runFirstTokenMs,
            latency_source:
              measuredModelDurationMs !== undefined ? "measured" : "derived",
            ...aiTraceMetadataProperties(runMetadata),
            ...(runPaused ? { status: "paused" } : {}),
            ...(cutOffReason ? { terminal_reason: cutOffReason } : {}),
            // A run that ended on a credential problem says which kind, so
            // the rate of each is a GROUP BY rather than a list of codes.
            ...(runStatus === "error" &&
            effectiveTerminalOutcome?.state === "failed"
              ? credentialStateTrackingProperties(effectiveTerminalOutcome.code)
              : {}),
            ...(droppedToolSpans > 0
              ? {
                  spans_dropped: droppedToolSpans,
                  spans_emitted: emittedToolSpans.length,
                }
              : {}),
          },
        });

        for (const span of emittedToolSpans) {
          const toolErrorDetail =
            span.status !== "error"
              ? undefined
              : toAiErrorDetail(undefined, {
                  code: toolSpanErrorClass.get(span.id) ?? "tool_error",
                });
          const toolOutputState =
            span.status === "error"
              ? "[tool error message omitted from telemetry]"
              : config.captureToolResults
                ? (span.metadata as { output?: unknown } | null)?.output
                : "[tool result withheld: captureToolResults is off for this app]";

          const requestingGeneration = toolSpanRoundTrip.get(span.id);
          emitAiSpanEvent({
            runId,
            threadId,
            userId,
            spanId: span.id,
            parentId:
              requestingGeneration !== undefined
                ? modelRoundTrips[requestingGeneration]?.spanId
                : undefined,
            spanName: span.name,
            latencySeconds: Math.round(span.durationMs) / 1000,
            isError: span.status === "error",
            error: toolErrorDetail,
            errorType: toolSpanErrorClass.get(span.id),
            createdAt: span.createdAt,
            browserSessionId,
            inputState: (span.metadata as { input?: unknown } | null)?.input,
            outputState: toolOutputState,
            extraProperties: {
              ...trackingIdentityProperties(),
              source: "agent_observability",
              span_type: "tool_call",
              ...toolSpanTracking.get(span.id),
            },
          });
        }
        // coercion-ok: a throw here would skip trace persistence below
      } catch {
        // LLM analytics must never affect the run or trace persistence.
      }

      const summary: TraceSummary = {
        runId,
        threadId,
        userId,
        orgId,
        totalSpans: spans.length,
        llmCalls: llmCallCount,
        toolCalls: toolCallCount,
        successfulTools,
        failedTools,
        totalDurationMs,
        totalCostCentsX100: costCentsX100,
        ...(costUnavailable ? { costUnavailable: true } : {}),
        totalInputTokens: usage?.inputTokens ?? 0,
        totalOutputTokens: usage?.outputTokens ?? 0,
        model: usage?.model ?? loopOpts.model,
        createdAt: runStart,
      };

      writeTraceData(spans, summary, runId, config).catch((error) =>
        reportTraceWriteFailure(runId, "write", error),
      );

      const runTerminalCode =
        effectiveTerminalOutcome?.state === "failed" ||
        effectiveTerminalOutcome?.state === "input_required"
          ? effectiveTerminalOutcome.code
          : errorCode;
      try {
        // Metrics are unsampled and independent of trace export.
        for (const [tripIndex, trip] of modelRoundTrips.entries()) {
          recordGenAiChat({
            requestModel: loopOpts.model,
            providerName: engineName,
            credentialOwner: engineCredentialOwner,
            supportedModels: engineSupportedModels,
            durationMs: trip.end - trip.start,
            failed:
              tripIndex === interruptedModelRoundTrip ||
              !trip.stopReason ||
              trip.stopReason === "error",
            // Only the last call's failure can be the one that ended the run.
            errorCode:
              trip.errorCode ??
              (tripIndex === modelRoundTrips.length - 1
                ? runTerminalCode
                : undefined),
            inputTokens: trip.usage?.inputTokens,
            outputTokens: trip.usage?.outputTokens,
          });
        }
        // Loops that never bracket model calls get no durations at all: a
        // failure-only duration here would read as a 100% failure rate.
        if (modelRoundTrips.length === 0 && usage?.usageReported) {
          recordGenAiChat({
            requestModel: loopOpts.model,
            providerName: engineName,
            credentialOwner: engineCredentialOwner,
            supportedModels: engineSupportedModels,
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
          });
        }
        // coercion-ok: metrics must never affect the run or trace export.
      } catch {
        // Metrics must never affect the run or trace export.
      }

      try {
        if (interruptedModelRoundTrip !== null) {
          finishOtelModelSpan(interruptedModelRoundTrip, {
            status: "error",
            errorMessage:
              errorMessage ?? "Model stream interrupted before completion.",
            errorCode: runTerminalCode,
            attributes: modelSpanAttributes(interruptedModelRoundTrip),
            endTime: runEnd,
          });
        }
        for (const [tripIndex, trip] of modelRoundTrips.entries()) {
          if (trip.stopReason && trip.stopReason !== "error") {
            finishOtelModelSpan(tripIndex, {
              status: "success",
              errorMessage: null,
              attributes: modelSpanAttributes(tripIndex),
              endTime: trip.end,
            });
          }
        }
        finishAwaitingOtelModelSpans(errorMessage, false, runTerminalCode);
        await Promise.all(
          [...pendingOtelModelSpans.values()].map((entry) => entry.spanPromise),
        );
        if (usage && modelRoundTrips.length === 0 && modelDispatchCount > 0) {
          const aggregateLlmSpan = await withAgentSpanContext(otelRunSpan, () =>
            startAgentSpan(
              `chat ${loopOpts.model}`,
              {
                "gen_ai.operation.name": "chat",
                "gen_ai.provider.name": engineName,
                "gen_ai.request.model": loopOpts.model,
              },
              otelRunSpan,
            ),
          );
          endRunTelemetrySpan(aggregateLlmSpan, {
            status: runStatus,
            errorMessage:
              errorMessage === null ? null : redactCapturedString(errorMessage),
            errorCode: runTerminalCode,
            attributes: {
              "gen_ai.response.model": usage.model,
              ...(usage.usageReported
                ? {
                    "gen_ai.usage.input_tokens": usage.inputTokens,
                    "gen_ai.usage.output_tokens": usage.outputTokens,
                    "gen_ai.usage.cache_read.input_tokens":
                      usage.cacheReadTokens,
                    "gen_ai.usage.cache_creation.input_tokens":
                      usage.cacheWriteTokens,
                  }
                : {}),
              "llm.cost_cents_x100": costUnavailable
                ? undefined
                : costCentsX100,
            },
          });
        }
        for (const modelSpan of openOtelModelSpans) {
          endRunTelemetrySpan(modelSpan, {
            status: "error",
            errorMessage: "Agent run ended before model_stream completed.",
            errorCode: runTerminalCode,
          });
        }
        openOtelModelSpans.clear();
        for (const toolSpan of openOtelToolSpans) {
          endToolTelemetrySpan(toolSpan, {
            status: "error",
            errorMessage: "Agent run ended before tool_done.",
          });
        }
        openOtelToolSpans.clear();
        endRunTelemetrySpan(otelRunSpan, {
          status: runStatus,
          errorMessage: redactCapturedError(errorMessage),
          attributes: {
            "agent.llm_calls": llmCallCount,
            "agent.follow_up_ms": usage?.followUpMs,
            "agent.follow_up_input_tokens": usage?.followUpInputTokens,
            "agent.tool_calls": toolCallCount,
            "agent.successful_tools": successfulTools,
            "agent.failed_tools": failedTools,
            "agent.duration_ms": totalDurationMs,
            "gen_ai.usage.input_tokens": usage?.usageReported
              ? usage.inputTokens
              : undefined,
            "gen_ai.usage.output_tokens": usage?.usageReported
              ? usage.outputTokens
              : undefined,
            "agent.cost_cents_x100": costUnavailable
              ? undefined
              : costCentsX100,
            "agent.terminal_state": effectiveTerminalOutcome?.state,
            "agent.terminal_code": runTerminalCode,
          },
        });
        // coercion-ok: OTel export must never break the run.
      } catch {
        // OTel export must never break the run.
      }
    } catch (instrumentationError) {
      captureError(instrumentationError, {
        tags: { source: "agent-observability", phase: "trace-finalize" },
        aiTraceId: runId,
        extra: { runId, threadId },
      });
    }
  }

  if (usage && opts.sentimentInput) {
    try {
      const precedingResponse = await precedingResponsePromise;
      if (precedingResponse) {
        const { inferAndTrackSentiment } = await import("./sentiment.js");
        await inferAndTrackSentiment({
          runEngine: loopOpts.engine,
          classifierModel: config.inferredSentimentModel,
          precedingResponseModel: precedingResponse.model,
          text: opts.sentimentInput,
          precedingRunId: precedingResponse.runId,
          classificationTriggerRunId: runId,
          threadId,
          userId,
          sampleRate: config.inferredSentimentSampleRate,
        });
      }
    } catch {
      // Optional inference must never alter the result of the main run.
    }
  }

  return usage!;
}

/**
 * A trace that fails to persist leaves the run unreviewable and makes a
 * thumbs-down for it unlinkable, so it is reported once per run and stage,
 * never silently and never per span.
 */
function reportTraceWriteFailure(
  runId: string,
  stage: TraceWriteStage,
  error: unknown,
  detail: Record<string, number> = {},
): void {
  recordTraceWriteFailure(stage, error);
  console.warn(
    `[agent-native] observability: could not persist trace ${stage} for run ${runId}`,
    {
      ...detail,
      error: toolErrorSignature(
        error instanceof Error ? error.message : String(error),
      ),
    },
  );
}

async function writeTraceData(
  spans: TraceSpan[],
  summary: TraceSummary,
  runId: string,
  config: ObservabilityConfig,
): Promise<void> {
  const { adoptTraceOrgForThread, insertTraceSpan, upsertTraceSummary } =
    await import("./store.js");
  let spanFailures = 0;
  let firstSpanError: unknown;
  await Promise.all(
    spans.map((span) =>
      insertTraceSpan({ ...span, orgId: summary.orgId ?? null }).catch(
        (error) => {
          spanFailures += 1;
          firstSpanError ??= error;
        },
      ),
    ),
  );
  if (spanFailures > 0) {
    reportTraceWriteFailure(runId, "spans", firstSpanError, {
      failed: spanFailures,
      total: spans.length,
    });
  }
  // Adoption reads other runs' summaries to detect a thread spanning orgs, so
  // it is only sound once this run's own org is on record too.
  const summaryWritten = await upsertTraceSummary(summary).then(
    () => true,
    (error) => {
      reportTraceWriteFailure(runId, "summary", error);
      return false;
    },
  );
  if (summaryWritten) {
    await adoptTraceOrgForThread(summary).catch((error) =>
      reportTraceWriteFailure(runId, "thread_org", error),
    );
  }

  try {
    const { evaluateRun } = await import("./evals.js");
    await evaluateRun(runId, { sampleRate: config.evalSampleRate });
  } catch {}
}
