import { getHeader } from "h3";

import {
  appendA2AArtifactLinks,
  extractA2APersistedMutationReceipts,
  type A2AArtifactResponseOptions,
  type A2APersistedMutationReceipt,
  type A2AToolResultSummary,
} from "../../a2a/artifact-response.js";
import { collectFinalResponseTextFromAgentEvents } from "../../a2a/response-text.js";
import type {
  A2AActionExecutionResult,
  A2AApprovalExecution,
  AgentSkill,
} from "../../a2a/types.js";
import {
  actionCallIntent,
  isActionExposedToExternalAgents,
  isMcpToolServed,
} from "../../action.js";
import { resolveMainChatMaxOutputTokens } from "../../agent/engine/output-tokens.js";
import type { EngineTool } from "../../agent/engine/types.js";
import {
  executeAgentToolCall,
  filterInitialEngineTools,
  resolveAgentRequestReasoningEffort,
  type ActionEntry,
  type AgentLoopOutcome,
  type AgentToolCallExecutionResult,
} from "../../agent/production-agent.js";
import { runAgentLoopDirectWithSoftTimeout } from "../../agent/run-loop-with-resume.js";
import { resolveRunSoftTimeoutMs } from "../../agent/run-manager.js";
import type { AgentChatEvent } from "../../agent/types.js";
import { getAppConfig } from "../../app-config/index.js";
import { isFrameworkGroupedAction } from "../../framework-tools.js";
import {
  hasRawQueryInput,
  isFrameworkRuntimeAction,
} from "../../mcp/action-eligibility.js";
import {
  isAuthenticatedReadAction,
  isAutoReadExcludedActionName,
} from "../../mcp/build-server.js";
export { hasRawQueryInput } from "../../mcp/action-eligibility.js";
import { approvalNoticeFor } from "../../mcp/execute-action-call.js";
import type { ExternalAgentPolicy } from "../../mcp/external-agent-policy.js";
import type { ReasoningEffort } from "../../shared/reasoning-effort.js";
import { withConfiguredAppBasePath } from "../app-base-path.js";
import { ensureRequestRunContext } from "../request-context.js";
import type { AgentChatPluginOptions } from "./plugin-options.js";

export function filterReadOnlyActions(
  actions: Record<string, ActionEntry>,
): Record<string, ActionEntry> {
  return Object.fromEntries(
    Object.entries(actions).filter(([, entry]) => entry.readOnly === true),
  );
}

export function filterAgentTools(
  actions: Record<string, ActionEntry>,
): Record<string, ActionEntry> {
  return Object.fromEntries(
    Object.entries(actions).filter(
      ([, entry]) => entry.agentTool !== false && entry.uiOnly !== true,
    ),
  );
}

export function filterMcpOnlyActions(
  actions: Record<string, ActionEntry>,
): Record<string, ActionEntry> {
  return Object.fromEntries(
    Object.entries(actions).filter(
      ([, entry]) =>
        entry.agentTool === false &&
        isMcpToolServed(entry.mcpTool) &&
        entry.uiOnly !== true,
    ),
  );
}

export function filterPublicAgentActions(
  actions: Record<string, ActionEntry>,
): Record<string, ActionEntry> {
  return Object.fromEntries(
    Object.entries(actions).filter(([, entry]) => {
      const config = entry.publicAgent;
      return (
        config?.expose === true &&
        config.readOnly === true &&
        config.requiresAuth !== true &&
        config.isConsequential !== true
      );
    }),
  );
}

// A run an outside caller started keeps the app's own actions, as the in-app
// agent has them (`mcpTool` and raw inputs are direct-MCP policy), and loses
// the framework runtime. Apply it after the request's actions merge and before
// `tool-search` attaches, so every set the run reads leaves out the same.
export function filterDelegatedRegistry(
  actions: Record<string, ActionEntry>,
): Record<string, ActionEntry> {
  return Object.fromEntries(
    Object.entries(filterAgentTools(actions)).filter(
      ([name, entry]) => !isFrameworkRuntimeAction(name, entry),
    ),
  );
}

export interface A2AExternalAgentSurface {
  connectorCatalog?: string[] | undefined;
  externalAgents?: ExternalAgentPolicy | undefined;
}

export function filterDirectA2AActions(
  actions: Record<string, ActionEntry>,
  options: A2AExternalAgentSurface,
): Record<string, ActionEntry> {
  const catalog = new Set(options.connectorCatalog ?? []);
  const denied = new Set(options.externalAgents?.denyActions ?? []);
  const autoReads = options.externalAgents?.authenticatedReads === "auto";

  return Object.fromEntries(
    Object.entries(actions).filter(([name, entry]) => {
      const exposure = entry.publicAgent;
      const selected =
        isMcpToolServed(entry.mcpTool) ||
        catalog.has(name) ||
        (autoReads &&
          isAuthenticatedReadAction(entry) &&
          !isAutoReadExcludedActionName(name));
      return (
        selected &&
        !denied.has(name) &&
        isActionExposedToExternalAgents(entry) &&
        entry.readOnly === true &&
        exposure?.expose === true &&
        exposure.readOnly === true &&
        exposure.requiresAuth === true &&
        (entry.needsApproval === undefined || entry.needsApproval === false) &&
        exposure.isConsequential !== true &&
        // Last: reading the parameters converts the action's schema, and this
        // runs over every action when the plugin mounts.
        (!hasRawQueryInput(entry) || exposure.allowRawQueryInput === true)
      );
    }),
  );
}

export function filterDirectA2AWriteActions(
  actions: Record<string, ActionEntry>,
  options: A2AExternalAgentSurface,
): Record<string, ActionEntry> {
  const catalog = new Set(options.connectorCatalog ?? []);
  const denied = new Set(options.externalAgents?.denyActions ?? []);

  return Object.fromEntries(
    Object.entries(actions).filter(([name, entry]) => {
      const exposure = entry.publicAgent;
      return (
        (isMcpToolServed(entry.mcpTool) || catalog.has(name)) &&
        !denied.has(name) &&
        isActionExposedToExternalAgents(entry) &&
        entry.readOnly !== true &&
        exposure?.expose === true &&
        exposure.readOnly === false &&
        exposure.directWrite === true &&
        exposure.requiresAuth === true &&
        (entry.needsApproval === undefined || entry.needsApproval === false) &&
        exposure.isConsequential !== true &&
        (!hasRawQueryInput(entry) || exposure.allowRawQueryInput === true)
      );
    }),
  );
}

/**
 * The action a direct A2A call may run. An opted-in write runs only for a
 * caller verified as the user: an organization credential that asserts one of
 * its members is not that member signing in.
 */
export function resolveDirectA2AAction(
  actions: Record<string, ActionEntry>,
  options: A2AExternalAgentSurface,
  action: string,
  identityAssurance: string | undefined,
): { entry: ActionEntry } | { refused: string } {
  const readable = filterDirectA2AActions(actions, options);
  const read = Object.hasOwn(readable, action) ? readable[action] : undefined;
  if (read) return { entry: read };
  const writable = filterDirectA2AWriteActions(actions, options);
  const write = Object.hasOwn(writable, action) ? writable[action] : undefined;
  if (!write) {
    return {
      refused:
        "Unknown or unavailable direct action. Direct cross-app action mode only accepts explicitly exposed read-only operations and writes the receiving app opted in by name; retry creates, updates, deletes, sends, saves, publishes, and other side effects with a natural-language message.",
    };
  }
  if (identityAssurance !== "user") {
    return {
      refused:
        "This direct write needs the signed-in user's own verified identity; an organization credential can't make it.",
    };
  }
  return { entry: write };
}

export function filterDelegatedA2ACapabilityActions(
  actions: Record<string, ActionEntry>,
  options: A2AExternalAgentSurface,
): Record<string, ActionEntry> {
  const denied = new Set(options.externalAgents?.denyActions ?? []);

  return Object.fromEntries(
    Object.entries(actions).filter(([name, entry]) => {
      const exposure = entry.publicAgent;
      return (
        !denied.has(name) &&
        isActionExposedToExternalAgents(entry) &&
        entry.readOnly !== true &&
        exposure?.expose === true &&
        exposure.readOnly === false &&
        exposure.directWrite !== true &&
        exposure.requiresAuth === true
      );
    }),
  );
}

export function buildPublicAgentA2ASkills(
  actions: Record<string, ActionEntry>,
): Array<{
  id: string;
  name: string;
  description: string;
  publicAgent: ActionEntry["publicAgent"];
  inputSchema?: Record<string, unknown>;
}> {
  return Object.entries(filterPublicAgentActions(actions)).map(
    ([name, entry]) => ({
      id: name,
      name,
      description: entry.tool.description,
      publicAgent: entry.publicAgent,
      ...(entry.tool.parameters
        ? {
            inputSchema: entry.tool.parameters as unknown as Record<
              string,
              unknown
            >,
          }
        : {}),
    }),
  );
}

export function buildAuthenticatedAgentA2ASkills(
  actions: Record<string, ActionEntry>,
  options: A2AExternalAgentSurface,
): AgentSkill[] {
  const directActions = filterDirectA2AActions(actions, options);
  const delegatedActions = filterDelegatedA2ACapabilityActions(
    actions,
    options,
  );

  return Object.entries(actions).flatMap(([name, entry]) => {
    const directEntry = directActions[name];
    const delegatedEntry = delegatedActions[name];
    if (!directEntry && !delegatedEntry) return [];

    if (directEntry) {
      return {
        id: name,
        name,
        description: entry.tool.description,
        publicAgent: entry.publicAgent,
        readOnly: true,
        ...(entry.tool.parameters
          ? {
              inputSchema: entry.tool.parameters as unknown as Record<
                string,
                unknown
              >,
            }
          : {}),
      };
    }

    return {
      id: name,
      name,
      description: entry.tool.description,
      publicAgent: entry.publicAgent,
      readOnly: false,
    };
  });
}

export { addAgentProfileExamples } from "../../a2a/app-profile.js";

export function resolveArtifactBaseUrl(event: any): string | undefined {
  const fromEnv =
    getAppConfig().app.url ?? process.env.URL ?? process.env.DEPLOY_URL;
  if (fromEnv) return withConfiguredAppBasePath(String(fromEnv));

  try {
    const proto = getHeader(event, "x-forwarded-proto") || "https";
    const host = getHeader(event, "host");
    if (host) return withConfiguredAppBasePath(`${proto}://${host}`);
  } catch {}

  return undefined;
}

export function assembleA2AFinalResponse(
  events: readonly AgentChatEvent[],
  toolResults: readonly A2AToolResultSummary[],
  options: A2AArtifactResponseOptions & {
    event?: any;
    outcome?: AgentLoopOutcome;
  } = {},
): {
  responseText: string;
  finalText: string;
  mutationReceipts: A2APersistedMutationReceipt[];
} {
  const terminalError = options.outcome
    ? terminalErrorFromOutcome(options.outcome)
    : getA2ATerminalErrorEvent(events);
  const responseText = collectFinalResponseTextFromAgentEvents(events, {
    fallbackToPreToolText: !terminalError,
  });
  const finalText = appendA2AArtifactLinks(responseText, [...toolResults], {
    baseUrl: options.baseUrl ?? resolveArtifactBaseUrl(options.event),
    includeReferencedArtifacts: true,
    includePersistedArtifactMarker: true,
    persistedArtifactSecret: options.persistedArtifactSecret,
    delegatedTaskId: options.delegatedTaskId,
  });
  const mutationReceipts = extractA2APersistedMutationReceipts(
    [...toolResults],
    options.persistedArtifactSecret
      ? {
          persistedArtifactSecrets: [options.persistedArtifactSecret],
          expectedDelegatedTaskId: options.delegatedTaskId,
        }
      : {},
  );
  if (terminalError) {
    const partialResult = finalText.trim()
      ? `\n\nPartial verified results before the failure:\n${finalText.trim()}`
      : "";
    throw new A2ATerminalResponseError(
      formatA2ATerminalError(terminalError) + partialResult,
      terminalError.errorCode,
    );
  }
  if (!finalText.trim()) {
    throw new Error(
      "Agent completed without a response or verified artifact.\ncode: empty_agent_response",
    );
  }
  return { responseText, finalText, mutationReceipts };
}

class A2ATerminalResponseError extends Error {
  readonly agentNativeErrorCode?: string;

  constructor(message: string, errorCode?: string) {
    super(message);
    this.name = "A2ATerminalResponseError";
    if (errorCode) this.agentNativeErrorCode = errorCode;
  }
}

/**
 * A call with no verified user cannot succeed on retry: the secrets between the
 * two apps have to be fixed by an admin. The wording follows the receiver's own
 * verification result; caller-supplied metadata, such as a claimed email, is
 * never read, echoed, or treated as identity.
 */
export function unverifiedA2AUserError(event?: unknown): Error {
  const verifiedAsOrganization =
    (event as { context?: { __a2aIdentityAssurance?: unknown } } | undefined)
      ?.context?.__a2aIdentityAssurance === "organization";
  return new A2ATerminalResponseError(
    (verifiedAsOrganization
      ? "This call was verified as an organization, not as a user. If the caller meant to act for a user, the A2A secrets are misaligned between the apps."
      : "This call arrived without a verified user.") +
      " This needs an admin fix: do not retry, and continue without this app.\ncode: permanent_precondition",
    "permanent_precondition",
  );
}

function terminalErrorFromOutcome(
  outcome: AgentLoopOutcome,
): Extract<AgentChatEvent, { type: "error" }> | null {
  if (outcome.state === "completed") return null;
  if (outcome.state === "failed") {
    return {
      type: "error",
      error: outcome.message,
      errorCode: outcome.code,
      recoverable: outcome.retryable,
    };
  }
  if (outcome.state === "input_required") {
    return {
      type: "error",
      error: outcome.message,
      errorCode: outcome.code,
      recoverable: true,
    };
  }
  return {
    type: "error",
    error: outcome.message ?? "Agent run was canceled.",
    errorCode: "canceled",
    recoverable: false,
  };
}

function getA2ATerminalErrorEvent(
  events: readonly AgentChatEvent[],
): Extract<AgentChatEvent, { type: "error" }> | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.type === "clear") continue;
    if (event.type === "done") return null;
    if (event.type === "error") return event;
    if (event.type === "tripwire") {
      return {
        type: "error",
        error: event.reason || "Agent stopped at a delegated-run guardrail.",
        errorCode: event.processor ? `tripwire:${event.processor}` : "tripwire",
        recoverable: true,
      };
    }
    if (event.type === "loop_limit") {
      return {
        type: "error",
        error:
          "Agent stopped before finishing at the delegated-run step limit.",
        errorCode: "loop_limit",
        recoverable: true,
      };
    }
    if (event.type === "auto_continue") {
      return {
        type: "error",
        error: `Agent stopped before finishing (${event.reason}).`,
        errorCode: event.reason,
        recoverable: true,
      };
    }
  }
  return null;
}

function formatA2ATerminalError(
  event: Extract<AgentChatEvent, { type: "error" }>,
): string {
  const parts = [
    event.error || "Agent failed before producing a final response.",
    event.errorCode ? `code: ${event.errorCode}` : "",
    event.details ? `details: ${event.details}` : "",
  ].filter(Boolean);
  return parts.join("\n");
}

type A2AAgentLoopRunner = typeof runAgentLoopDirectWithSoftTimeout;

export const DEFAULT_DELEGATED_MAX_ITERATIONS = 80;
export const DEFAULT_DELEGATED_MAX_RUN_INPUT_TOKENS = 5_000_000;
export const DEFAULT_DELEGATED_MAX_TOOL_RESULT_CHARS = 20_000;

function delegatedTimeBudgetNote(
  runSoftTimeoutMs: number | undefined,
  backgroundFunction: boolean,
): string {
  const softTimeoutMs = resolveRunSoftTimeoutMs(runSoftTimeoutMs, {
    useHostedDefault: true,
    backgroundFunction,
  });
  if (!Number.isFinite(softTimeoutMs) || softTimeoutMs <= 0) return "";
  const seconds = Math.max(1, Math.round(softTimeoutMs / 1000));
  return (
    `\n<delegated-time-budget>\n` +
    `This step is cut off after about ${seconds} seconds. Scope the work to fit it. ` +
    `Prefer one decisive action over exploring, and note that a single tool call plus a model ` +
    `response commonly takes tens of seconds — so plan on completing very few steps, not many. ` +
    `If the objective cannot be finished in that window, return the best grounded partial answer ` +
    `and say what is missing. Do not begin work you cannot finish, and do not treat this budget ` +
    `as a reason to skip verifying what you do report.\n` +
    `</delegated-time-budget>`
  );
}

export const DELEGATED_AGENT_EXECUTION_CONTRACT = `
<delegated-agent-contract>
This request was delegated by another app. You are the specialist owner of the work.
- Interpret the caller's natural-language objective using your own instructions, skills, data dictionary, credentials, and tools. Choose providers, schemas, queries, and joins here; never ask the caller to invent SQL or source-specific implementation details for you.
- Finish the objective autonomously in this delegated turn whenever a safe, reasonable default exists. Do not bounce the work back with UI-navigation requests, implementation questions, or intermediate status. Ask for input only when authorization, missing credentials, or a consequential user choice truly blocks progress.
- When evidence is incomplete, return the best grounded partial answer with explicit coverage gaps instead of refusing or asking the caller to choose your source, filter, dashboard, or workflow.
- Reach for your own registered actions first and by name. They are the same actions this app's interactive chat uses and are almost always the shortest path to the answer. Do not rediscover your own capabilities by exploring, and never use a shell, filesystem, or code-execution tool to do what one of your actions already does — that is the difference between answering in seconds and answering in minutes.
- Minimize round trips. Filter, join, aggregate, paginate, stage, and reduce large datasets inside your own tools rather than returning raw records or transcripts.
- Return a concise caller-ready result with the answer, source and coverage details, relevant counts or IDs, caveats/partial gaps, and exact artifact URLs. Do not return tool transcripts or large raw payloads.
</delegated-agent-contract>`;

export interface DelegatedAgentLoopTelemetry {
  runId: string;
  threadId: string | null;
  userId: string | null;
  delegation: {
    protocol: "a2a" | "mcp";
    callerApp?: string;
    taskId?: string;
    parentRunId?: string;
    parentTurnId?: string;
  };
}

interface DelegatedAgentLoopOptions {
  runner?: A2AAgentLoopRunner;
  telemetry?: DelegatedAgentLoopTelemetry;
}

async function runDelegatedAgentLoop(
  runOptions: Parameters<A2AAgentLoopRunner>[0],
  pluginOptions: Pick<
    AgentChatPluginOptions,
    "delegatedRunPolicy" | "finalResponseGuard" | "runSoftTimeoutMs"
  >,
  timeoutOptions: Parameters<A2AAgentLoopRunner>[2],
  options: DelegatedAgentLoopOptions,
) {
  const runner = options.runner ?? runAgentLoopDirectWithSoftTimeout;
  const policy = pluginOptions.delegatedRunPolicy;
  const configuredHardToolResultCap = runOptions.toolLimits?.hardMaxResultChars;
  const delegatedHardToolResultCap =
    policy?.maxToolResultChars ?? DEFAULT_DELEGATED_MAX_TOOL_RESULT_CHARS;
  const resolvedRunOptions = {
    ...runOptions,
    systemPrompt:
      runOptions.systemPrompt +
      DELEGATED_AGENT_EXECUTION_CONTRACT +
      delegatedTimeBudgetNote(
        pluginOptions.runSoftTimeoutMs,
        timeoutOptions?.backgroundFunction === true,
      ),
    // Delegated runs resolve their own model and do not pass through the
    // interactive request handler's output-token setup. Use the same
    // model-aware headroom here so reasoning models (notably GPT-5.x) do
    // not spend the small internal default entirely on reasoning before
    // emitting a tool call or answer. Preserve explicit test/caller values.
    maxOutputTokens:
      runOptions.maxOutputTokens ??
      resolveMainChatMaxOutputTokens(runOptions.model),
    reasoningEffort:
      runOptions.reasoningEffort ??
      resolveAgentRequestReasoningEffort({ model: runOptions.model }),
    maxIterations:
      runOptions.maxIterations ??
      policy?.maxIterations ??
      DEFAULT_DELEGATED_MAX_ITERATIONS,
    maxRunInputTokens:
      runOptions.maxRunInputTokens ??
      policy?.maxRunInputTokens ??
      DEFAULT_DELEGATED_MAX_RUN_INPUT_TOKENS,
    toolLimits: {
      ...(runOptions.toolLimits ?? {}),
      hardMaxResultChars:
        typeof configuredHardToolResultCap === "number"
          ? Math.min(configuredHardToolResultCap, delegatedHardToolResultCap)
          : delegatedHardToolResultCap,
    },
    finalResponseGuard: pluginOptions.finalResponseGuard,
    // Actions this run calls record the model and effort from the run
    // context, which a rate-limit fallback or an effort step-down changes.
    onModelSettings: (
      model: string,
      reasoningEffort: ReasoningEffort | undefined,
    ) => {
      runOptions.onModelSettings?.(model, reasoningEffort);
      const runContext = ensureRequestRunContext();
      if (runContext) {
        runContext.model = model;
        runContext.reasoningEffort = reasoningEffort;
      }
    },
  };
  const execute = (loopOptions = resolvedRunOptions) =>
    runner(loopOptions, pluginOptions.runSoftTimeoutMs, timeoutOptions);

  if (!options.telemetry) return execute();

  let instrumented = false;
  try {
    const { getObservabilityConfig, instrumentAgentLoop } =
      await import("../../observability/traces.js");
    const config = await getObservabilityConfig();
    if (config.enabled) {
      instrumented = true;
      return await instrumentAgentLoop({
        runAgentLoop: (loopOptions) =>
          execute(
            loopOptions as Parameters<A2AAgentLoopRunner>[0] &
              typeof resolvedRunOptions,
          ),
        loopOpts: resolvedRunOptions,
        runId: options.telemetry.runId,
        threadId: options.telemetry.threadId,
        userId: options.telemetry.userId,
        config,
        delegation: options.telemetry.delegation,
      });
    }
  } catch (error) {
    if (instrumented) throw error;
  }
  return execute();
}

// The A2A task failure carries `agentNativeErrorCode`; an engine failure thrown
// out of the loop only has `errorCode`. Without this the caller gets the prose
// ("No LLM provider is connected") but not the typed cause, so it cannot tell a
// peer that will never answer from one worth retrying.
function withAgentNativeErrorCode(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  const typed = error as {
    errorCode?: unknown;
    agentNativeErrorCode?: unknown;
  };
  if (typed.agentNativeErrorCode) return error;
  const code =
    typeof typed.errorCode === "string" ? typed.errorCode.trim() : "";
  return code ? Object.assign(error, { agentNativeErrorCode: code }) : error;
}

export async function runA2AAgentLoop(
  runOptions: Parameters<A2AAgentLoopRunner>[0],
  pluginOptions: Pick<
    AgentChatPluginOptions,
    "delegatedRunPolicy" | "finalResponseGuard" | "runSoftTimeoutMs"
  >,
  timeoutOptions: Parameters<A2AAgentLoopRunner>[2],
  options: DelegatedAgentLoopOptions = {},
) {
  try {
    return await runDelegatedAgentLoop(
      runOptions,
      pluginOptions,
      timeoutOptions,
      options,
    );
  } catch (error) {
    throw withAgentNativeErrorCode(error);
  }
}

/** A direct A2A call's result, with the effect a failed call can still report. */
export function a2aActionResult(
  result: Exclude<
    AgentToolCallExecutionResult,
    { status: "approval_required" }
  >,
): A2AActionExecutionResult {
  return {
    status: result.status,
    output: result.output,
    ...(result.completedSideEffect === undefined
      ? {}
      : { completedSideEffect: result.completedSideEffect }),
  };
}

/** The action's `approvalNotice` for the tool call an A2A task paused on. */
export async function a2aApprovalNotice(
  approval: A2AApprovalExecution & { createdAt: number },
  options: {
    actions: Record<string, ActionEntry>;
    appId?: string | undefined;
    signal: AbortSignal;
  },
): Promise<string | undefined> {
  if (!Object.hasOwn(options.actions, approval.tool)) return undefined;
  const entry = options.actions[approval.tool];
  if (!entry.approvalNotice) return undefined;
  const intent = await actionCallIntent(entry, approval.input);
  if (!intent.valid) throw intent.error;
  return approvalNoticeFor(entry, intent, {
    caller: "tool",
    userEmail: approval.ownerEmail,
    orgId: approval.orgId ?? null,
    ...(options.appId ? { appId: options.appId } : {}),
    actionName: approval.tool,
    networkProtocol: "a2a",
    networkId: approval.taskId,
    signal: options.signal,
    askedAt: approval.createdAt,
  });
}

/**
 * Runs the tool call an A2A task paused on, once its owner approved it, under
 * the approval's execution lease: its thread, its turn, and its signal.
 */
export async function executeApprovedA2AToolCall(
  approval: A2AApprovalExecution,
  options: {
    actions: Record<string, ActionEntry>;
    appId?: string;
    signal?: AbortSignal;
    threadId?: string;
    turnId?: string;
  },
): Promise<A2AActionExecutionResult> {
  const result = await executeAgentToolCall({
    actions: options.actions,
    name: approval.tool,
    input: approval.input,
    signal: options.signal,
    threadId: options.threadId,
    turnId: options.turnId,
    callId: approval.callId,
    ownerEmail: approval.ownerEmail,
    orgId: approval.orgId ?? null,
    appId: options.appId,
    caller: "tool",
    networkProtocol: "a2a",
    networkId: approval.taskId,
    approvedToolCalls: [approval.approvalKey],
    // The replay runs under the lease's thread and turn, never the task's
    // own: as the replay's thread and turn, the task id would load the task's
    // journal and ledger, where an earlier identical call could stand in for
    // this approved one. So the task id reaches the approved call's own audit
    // rows only. Its caller app is not stored with the approval, so
    // `networkPeer` stays empty.
    auditOverride: {
      networkProtocol: "a2a",
      networkId: approval.taskId,
      runId: approval.taskId,
      threadId: approval.taskId,
      turnId: approval.taskId,
      approval: "a2a-review",
    },
  });
  if (result.status === "approval_required") {
    return {
      status: "failed",
      output:
        "The approved action was unexpectedly gated again and did not run.",
    };
  }
  return a2aActionResult(result);
}

export function runMCPAgentLoop(
  runOptions: Parameters<A2AAgentLoopRunner>[0],
  pluginOptions: Pick<
    AgentChatPluginOptions,
    "delegatedRunPolicy" | "finalResponseGuard" | "runSoftTimeoutMs"
  >,
  timeoutOptions: Parameters<A2AAgentLoopRunner>[2],
  options: DelegatedAgentLoopOptions = {},
) {
  return runDelegatedAgentLoop(
    runOptions,
    pluginOptions,
    timeoutOptions,
    options,
  );
}

export function createA2AEngineToolSurface(
  availableTools: EngineTool[],
  initialToolNames?: string[],
  options: {
    receiverOwnsObjective?: boolean;
    localCapabilityNames?: string[];
  } = {},
): { tools: EngineTool[]; availableTools: EngineTool[] } {
  const selectedInitialNames = options.receiverOwnsObjective
    ? [
        ...new Set([
          ...(initialToolNames ?? []),
          ...(options.localCapabilityNames ?? []),
        ]),
      ]
    : initialToolNames;
  const initialTools = filterInitialEngineTools(
    availableTools,
    selectedInitialNames,
  );
  return {
    tools: options.receiverOwnsObjective
      ? initialTools.filter(
          (tool) =>
            tool.name !== "describe-workspace-apps" &&
            tool.name !== "call-agent",
        )
      : initialTools,
    availableTools,
  };
}

export function isSelectedA2AReceiver(
  selectedReceiverApp: string | undefined,
  appId: string | undefined,
): boolean {
  const normalize = (value: string | undefined) =>
    value
      ?.trim()
      .toLowerCase()
      .replace(/^agent-native-/, "") ?? "";
  const selected = normalize(selectedReceiverApp);
  return selected.length > 0 && selected === normalize(appId);
}

export function shouldSelectedA2AReceiverOwnObjective(options: {
  authenticatedCallerEmail: string;
  enabled: boolean;
  selectedReceiverApp: string | undefined;
  appId: string | undefined;
}): boolean {
  return (
    options.authenticatedCallerEmail.trim().length > 0 &&
    options.enabled &&
    isSelectedA2AReceiver(options.selectedReceiverApp, options.appId)
  );
}

export function buildSelectedA2AReceiverContext(appId: string): string {
  return `
<selected-a2a-receiver>
selectedApp: ${appId}
The caller already selected this app to own the current objective. Start with this app's declared local capabilities and use tool-search for another local action when needed. A resource name that resembles a different app is not a routing decision. Delegate again only for a genuinely separate subtask; do not substitute another app for loading this app's own actions.
</selected-a2a-receiver>`;
}

export function resolveInitialToolNames(
  templateActions: Record<string, ActionEntry>,
  configured?: string[],
): string[] {
  const entries = Object.entries(templateActions);
  const eager = entries
    .filter(([, entry]) => entry.deferLoading === false)
    .map(([name]) => name);
  if (configured) return [...new Set([...configured, ...eager])];
  if (eager.length > 0) return eager;
  return entries
    .filter(
      ([name, entry]) =>
        !isFrameworkGroupedAction(name, entry) && entry.deferLoading !== true,
    )
    .map(([name]) => name);
}
