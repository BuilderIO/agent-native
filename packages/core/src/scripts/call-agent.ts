import { createHash, randomUUID } from "node:crypto";

import { parseA2AAgentActivityPart } from "../a2a/activity.js";
import {
  ANTHROPIC_MANAGED_AGENTS_METADATA_KEY,
  createAnthropicManagedAgentsHandler,
  type AnthropicManagedAgentConfirmation,
  type AnthropicManagedAgentContinuation,
} from "../a2a/anthropic-managed-agents.js";
import {
  A2ATaskTimeoutError,
  getGlobalA2ASecret,
  MAX_A2A_CALLER_RESPONSE_CHARS,
  callAgent,
  canAnswerTask,
} from "../a2a/client.js";
import { MAX_A2A_DELEGATION_HOPS } from "../a2a/correlation.js";
import { invokeAgentAction } from "../a2a/invoke.js";
import {
  RemoteAgentAuthError,
  RemoteAgentCredentialRejectedError,
  resolveRemoteAgentToken,
} from "../a2a/remote-agent-auth.js";
import type {
  A2AConnectionRequestMetadata,
  A2ACorrelationMetadata,
  A2AHandlerResult,
  A2ASourceContext,
  A2ASourceContextReference,
  FilePart,
  Task,
} from "../a2a/types.js";
import {
  formatLlmCredentialErrorMessage,
  isLlmCredentialError,
} from "../agent/engine/credential-errors.js";
import type { ActionRunContext } from "../agent/production-agent.js";
import type { A2APeerApproval, ActionTool } from "../agent/types.js";
import { A2A_CONTINUATION_QUEUED_MARKER } from "../integrations/a2a-continuation-marker.js";
import { trackingIdentityProperties } from "../observability/tracking-identity.js";
import { getOrgDomain, getOrgA2ASecret } from "../org/context.js";
import {
  discoverAgents,
  findAgent,
  type DiscoveredAgent,
} from "../server/agent-discovery.js";
import {
  getRequestUserEmail,
  getRequestOrgId,
  getRequestRunContext,
  isIntegrationCallerRequest,
  getIntegrationRequestContext,
} from "../server/request-context.js";
import { wrapDiagnosticSnippet } from "../shared/diagnostic-snippet.js";
import { track } from "../tracking/registry.js";

const DEFAULT_SERVERLESS_INTEGRATION_A2A_TIMEOUT_MS = 18_000;
const NETLIFY_INTEGRATION_A2A_TIMEOUT_MS = 2_000;
const NETLIFY_INTEGRATION_A2A_SUBMISSION_TIMEOUT_MS = 15_000;
const RUN_DEADLINE_A2A_RETURN_HEADROOM_MS = 1_500;
const MIN_RUN_DEADLINE_A2A_WAIT_MS = 2_000;
const MAX_A2A_WAIT_MS = 5 * 60_000;
const A2A_INVOCATION_EVENT = "$a2a_invocation";

type A2AInvocationStatus = "success" | "pending" | "error";
type A2AInvocationMode = "message" | "task_poll" | "direct_action";

function trackA2AInvocation(args: {
  invocationId: string;
  callerApp?: string;
  targetApp: string;
  mode: A2AInvocationMode;
  status: A2AInvocationStatus;
  startedAt: number;
  taskId?: string;
  terminalCode?: string;
  correlation: A2ACorrelationMetadata;
}): void {
  try {
    track(
      A2A_INVOCATION_EVENT,
      {
        ...trackingIdentityProperties(),
        source: "a2a_delegation",
        invocation_id: args.invocationId,
        caller_app: args.callerApp ?? "unknown",
        target_app: args.targetApp,
        mode: args.mode,
        status: args.status,
        duration_ms: Math.max(0, Date.now() - args.startedAt),
        task_id: args.taskId,
        terminal_code: args.terminalCode,
        delegation_depth: args.correlation.delegationDepth,
        parent_run_id: args.correlation.parentRunId,
        parent_turn_id: args.correlation.parentTurnId,
      },
      { userId: getRequestUserEmail() },
    );
  } catch {
    // Tracking must never affect delegation.
  }
}

function buildDelegationCorrelation(
  context: ActionRunContext | undefined,
  selfAppId: string | undefined,
  invocationId?: string,
  selectedReceiverApp?: string,
): A2ACorrelationMetadata {
  const self = normalizeAppHandle(selfAppId);
  const inheritedVisited = Array.isArray(context?.visitedApps)
    ? context.visitedApps.map(normalizeAppHandle).filter(Boolean)
    : [];
  const visitedApps = self
    ? [...new Set([...inheritedVisited, self])]
    : [...new Set(inheritedVisited)];
  const inheritedDepth = Number.isInteger(context?.delegationDepth)
    ? Math.max(0, Number(context?.delegationDepth))
    : 0;
  const callerModel = getRequestRunContext()?.model?.trim();
  return {
    ...(selfAppId?.trim() ? { callerApp: selfAppId.trim() } : {}),
    ...(selectedReceiverApp ? { selectedReceiverApp } : {}),
    ...(callerModel ? { callerModel } : {}),
    ...(context?.threadId ? { callerThreadId: context.threadId } : {}),
    ...(context?.runId ? { parentRunId: context.runId } : {}),
    ...(context?.turnId ? { parentTurnId: context.turnId } : {}),
    ...(invocationId ? { invocationId } : {}),
    delegationDepth: Math.min(MAX_A2A_DELEGATION_HOPS, inheritedDepth + 1),
    ...(visitedApps.length > 0 ? { visitedApps } : {}),
  };
}

function normalizeAppHandle(value: unknown): string {
  return typeof value === "string"
    ? value
        .trim()
        .toLowerCase()
        .replace(/^agent-native-/, "")
    : "";
}

function questionIdOf(task: unknown): string {
  const { status } = task as { status: unknown };
  return createHash("sha256")
    .update(JSON.stringify(status))
    .digest("hex")
    .slice(0, 12);
}

function terminalTaskError(value: unknown): {
  canReply: boolean;
  questionId?: string;
  state: string;
  taskId?: string;
  responseText?: string;
  errorCode?: string;
  connectionProvider?: string;
  approval?: A2APeerApproval;
} | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (candidate.name !== "A2ATaskTerminalError") return null;
  const connectionProvider = connectionRequestProvider(candidate.task);
  const approval = peerApprovalRequest(candidate.task);
  const canReply = canAnswerTask(candidate.task);
  return {
    canReply,
    ...(canReply ? { questionId: questionIdOf(candidate.task) } : {}),
    ...(approval ? { approval } : {}),
    state: stringifyValue(candidate.state ?? "failed"),
    ...(typeof candidate.taskId === "string"
      ? { taskId: candidate.taskId }
      : {}),
    ...(typeof candidate.responseText === "string"
      ? { responseText: candidate.responseText }
      : {}),
    ...(typeof candidate.errorCode === "string"
      ? { errorCode: candidate.errorCode }
      : {}),
    ...(connectionProvider ? { connectionProvider } : {}),
  };
}

// Only the typed code decides, so a peer whose answer merely mentions a
// credential is never skipped. permanent_precondition and a typed LLM credential
// failure (missing_credentials, or a provider rejection such as http_401,
// http_403, invalid_api_key) block the peer for the rest of the turn. Budget and
// timeout codes stay retryable, and so does a2a_auth_rejected: that is the
// caller's own auth to the peer, not the peer's LLM credential. The text that
// told the model not to retry is also what a retry is answered with, so each
// cause stays named as what it is.
function recordChildTaskFailure(
  context: ActionRunContext | undefined,
  targetHandle: string,
  agentName: string,
  terminal: { state: string; errorCode?: string },
  detail: string,
  agentUrl?: string,
): { permanentText?: string; terminalCode: string } {
  const cause =
    terminal.errorCode === "permanent_precondition"
      ? `The ${agentName} agent could not complete this delegated request because one of its actions hit a permanent precondition.`
      : isLlmCredentialError(undefined, terminal.errorCode)
        ? formatLlmCredentialErrorMessage({
            agentName,
            connectUrl: peerOrigin(agentUrl),
          })
        : undefined;
  const permanentText = cause
    ? `${cause} Do not call ${agentName} again this turn; continue with other sources.` +
      (detail ? `\n\nRemote detail:\n${wrapDiagnosticSnippet(detail)}` : "")
    : undefined;
  if (permanentText) {
    context?.blockedA2ATargets?.set(targetHandle, permanentText);
  }
  return {
    permanentText,
    terminalCode:
      terminal.errorCode === "permanent_precondition"
        ? "a2a_child_permanent_precondition"
        : (terminal.errorCode ?? terminal.state),
  };
}

const CONNECTION_REQUEST_REASONS = new Set<unknown>([
  "connect",
  "grant",
  "reauthorize",
  "admin_required",
] satisfies A2AConnectionRequestMetadata["reason"][]);

// Mirrors the validation in production-agent.ts parseA2AConnectionRequest; only
// the provider is needed to word the result.
function connectionRequestProvider(task: unknown): string | undefined {
  const request = (task as Task | undefined)?.status?.message?.metadata
    ?.agentNativeConnectionRequest as
    | Partial<A2AConnectionRequestMetadata>
    | undefined;
  if (
    !request ||
    typeof request !== "object" ||
    request.version !== 1 ||
    !CONNECTION_REQUEST_REASONS.has(request.reason)
  ) {
    return;
  }
  const provider =
    typeof request.provider === "string" ? request.provider.trim() : "";
  return provider && provider.length <= 120 ? provider : undefined;
}

// The receiver's agent-chat plugin sets this when one of its actions waits for
// a person to approve it in that app.
function peerApprovalRequest(task: unknown): A2APeerApproval | undefined {
  const request = (task as Partial<Task> | undefined)?.status?.message?.metadata
    ?.agentNativeApproval as Partial<A2APeerApproval> | undefined;
  if (!request || typeof request !== "object") return undefined;
  const id = typeof request.id === "string" ? request.id.trim() : "";
  const tool = typeof request.tool === "string" ? request.tool.trim() : "";
  const url = typeof request.url === "string" ? request.url.trim() : "";
  if (!id || id.length > 200 || !tool || tool.length > 200) return undefined;
  if (!url || url.length > 2_048) return undefined;
  return { id, tool, url };
}

// The chat links the person straight to this page, so it must be the peer's
// own approval page for this approval, on the peer's origin.
function approvalOnPeerOrigin(
  approval: A2APeerApproval | undefined,
  agentUrl: string,
): A2APeerApproval | undefined {
  if (!approval) return undefined;
  let peer: URL;
  let page: URL;
  try {
    peer = new URL(agentUrl);
    page = new URL(approval.url, peer);
  } catch {
    // coercion-ok: an unparseable approval URL gets no card; the text still names it.
    return undefined;
  }
  if (
    (page.protocol !== "https:" && page.protocol !== "http:") ||
    page.origin !== peer.origin ||
    page.username ||
    page.password ||
    !page.pathname.endsWith(`/a2a/approvals/${encodeURIComponent(approval.id)}`)
  ) {
    return undefined;
  }
  return { ...approval, url: page.href };
}

// A connection is made by the user in the peer app; the model can neither
// supply it nor wait for it, so the peer is blocked for the rest of the turn.
function inputRequiredOutcome(
  context: ActionRunContext | undefined,
  targetHandle: string,
  agentName: string,
  agentIdOrName: string,
  terminal: {
    canReply: boolean;
    questionId?: string;
    taskId?: string;
    responseText?: string;
    errorCode?: string;
    connectionProvider?: string;
  },
): { text: string; terminalCode: string } {
  const provider = terminal.connectionProvider;
  if (!provider) {
    return {
      text: formatInputRequiredWaitInstruction(
        agentName,
        terminal,
        agentIdOrName,
      ),
      terminalCode: terminal.errorCode ?? "input_required",
    };
  }
  const text =
    `The ${agentName} agent needs ${provider} connected by the user in ${agentName}. ` +
    `Do not retry or wait for it; continue without ${agentName} for this part, or tell the user to connect ${provider} in ${agentName}.`;
  context?.blockedA2ATargets?.set(targetHandle, text);
  return { text, terminalCode: "connection_required" };
}

class A2AInvocationError extends Error {
  readonly taskId?: string;
  readonly errorCode?: string;

  constructor(
    message: string,
    options: { taskId?: string; errorCode?: string } = {},
  ) {
    super(message);
    this.name = "A2AInvocationError";
    this.taskId = options.taskId;
    this.errorCode = options.errorCode;
  }
}

/**
 * An unresolvable delegation target used to leave this tool as a plain
 * `Error: ...` string. The agent loop scores a returned string as a SUCCESSFUL
 * tool call — no `isError`, no loop-breaker entry — and because the return
 * happened before the tracked call began, no `$a2a_invocation` row was written
 * either, so the single most common cross-app failure was invisible in logs and
 * telemetry at once. Handed a "successful" result that merely contains prose,
 * the model is free to retell it: in production it retold a target it could not
 * resolve as "The Plans app is temporarily unavailable", inventing an outage
 * that never happened. Resolution failure is a caller-side naming or
 * registration fault and never remote downtime, so say so in the message the
 * model receives.
 */
function unresolvableAgentTargetError(
  requestedAgent: string,
  available: Array<{ id: string; name: string; aliases?: string[] }>,
  callerApp: string | undefined,
  correlation: A2ACorrelationMetadata,
  mode: A2AInvocationMode,
): A2AInvocationError {
  const connected = available.map((a) => a.id).join(", ");
  const suggestions = suggestAgentTargets(requestedAgent, available);
  console.error(
    `[call-agent] Unresolvable delegation target "${requestedAgent}" from ${
      callerApp || "unknown"
    }. Connected agents: ${connected || "(none)"}`,
  );
  trackA2AInvocation({
    invocationId: randomUUID(),
    callerApp,
    targetApp: normalizeAppHandle(requestedAgent) || "unknown",
    mode,
    status: "error",
    startedAt: Date.now(),
    terminalCode: "agent_not_found",
    correlation,
  });
  return new A2AInvocationError(
    `No connected agent matches "${requestedAgent}". This is a target-resolution failure, ` +
      "not an outage: do not describe the app as unavailable, down, or temporarily broken. " +
      (suggestions.length > 0
        ? `Possible matches: ${suggestions.join(", ")}. Retry with one of those exact ids, or tell the user that "${requestedAgent}" is not connected to this workspace.`
        : `No close matches were found. Tell the user that "${requestedAgent}" is not connected to this workspace.`),
    { errorCode: "agent_not_found" },
  );
}

function normalizeAgentSuggestion(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function agentNameDistance(left: string, right: string): number {
  const previous = Array.from(
    { length: right.length + 1 },
    (_, index) => index,
  );
  for (let i = 1; i <= left.length; i++) {
    let diagonal = previous[0]!;
    previous[0] = i;
    for (let j = 1; j <= right.length; j++) {
      const above = previous[j]!;
      previous[j] = Math.min(
        previous[j]! + 1,
        previous[j - 1]! + 1,
        diagonal + (left[i - 1] === right[j - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return previous[right.length]!;
}

function suggestAgentTargets(
  requestedAgent: string,
  available: Array<{ id: string; name: string; aliases?: string[] }>,
): string[] {
  const requested = normalizeAgentSuggestion(requestedAgent);
  if (!requested) return [];
  return available
    .map((agent) => {
      const labels = [agent.id, agent.name, ...(agent.aliases ?? [])]
        .map(normalizeAgentSuggestion)
        .filter(Boolean);
      const distance = Math.min(
        ...labels.map((label) =>
          label.includes(requested) || requested.includes(label)
            ? 0
            : agentNameDistance(requested, label),
        ),
      );
      return { id: agent.id, distance };
    })
    .filter(
      ({ distance }) =>
        distance <= Math.max(2, Math.floor(requested.length / 3)),
    )
    .sort(
      (left, right) =>
        left.distance - right.distance || left.id.localeCompare(right.id),
    )
    .slice(0, 3)
    .map(({ id }) => id);
}

function buildMessageIdempotencyKey(
  originatingTurnId: string | undefined,
  target: string,
  exactMessage: string,
  files: FilePart["file"][],
): string | undefined {
  if (!originatingTurnId) return undefined;
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        originatingTurnId,
        target,
        message: exactMessage,
        // A retry that adds attachments is a different request, not a duplicate.
        ...(files.length > 0 ? { files } : {}),
      }),
    )
    .digest("hex");
  return `v1:${digest}`;
}

function buildReplyIdempotencyKey(
  taskId: string,
  questionId: string,
  answer: string,
  files: FilePart["file"][],
): string {
  const digest = createHash("sha256")
    .update(JSON.stringify([taskId, questionId, answer, files]))
    .digest("hex");
  return `v1:${digest}`;
}

function parseTimeoutMs(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return Math.floor(parsed);
}

function hasExplicitNonHostedNetlifyOverride(): boolean {
  return (
    process.env.NETLIFY_LOCAL === "true" || process.env.NETLIFY === "false"
  );
}

function isNetlifyHostedRuntimeForIntegrationCall(): boolean {
  if (hasExplicitNonHostedNetlifyOverride()) return false;
  if (process.env.NETLIFY && process.env.NETLIFY !== "false") return true;

  return Boolean(process.env.SITE_ID); // guard:allow-env-credential -- Netlify's read-only public site identifier is a runtime host marker, not a user credential.
}

function isServerlessHost(): boolean {
  if (hasExplicitNonHostedNetlifyOverride()) return false;

  return (
    isNetlifyHostedRuntimeForIntegrationCall() ||
    !!process.env.AWS_LAMBDA_FUNCTION_NAME ||
    !!process.env.VERCEL ||
    "__cf_env" in globalThis ||
    "__env__" in globalThis
  );
}

function getIntegrationCallTimeoutMs(): number | undefined {
  if (!isServerlessHost() || !isIntegrationCallerRequest()) return undefined;

  const configured = parseTimeoutMs(
    process.env.AGENT_NATIVE_INTEGRATION_A2A_TIMEOUT_MS,
  );
  if (configured !== undefined) return configured;

  if (isNetlifyHostedRuntimeForIntegrationCall()) {
    return NETLIFY_INTEGRATION_A2A_TIMEOUT_MS;
  }

  return DEFAULT_SERVERLESS_INTEGRATION_A2A_TIMEOUT_MS;
}

/**
 * How long to wait on the remote task so this call returns its taskId before
 * the agent loop cuts it off. A call cut off mid-wait loses the taskId, so the
 * next run slice cannot resume the same task and the turn ends at its time
 * limit instead.
 */
function runDeadlineWaitMs(context?: ActionRunContext): number | undefined {
  const deadlineAt = context?.deadlineAt;
  if (typeof deadlineAt !== "number" || !Number.isFinite(deadlineAt)) {
    return undefined;
  }
  const remainingMs =
    deadlineAt - Date.now() - RUN_DEADLINE_A2A_RETURN_HEADROOM_MS;
  if (remainingMs >= MAX_A2A_WAIT_MS) return undefined;
  return Math.max(MIN_RUN_DEADLINE_A2A_WAIT_MS, Math.floor(remainingMs));
}

function boundedA2AWait(
  context: ActionRunContext | undefined,
  options: { integration: boolean },
): { timeoutMs: number; submissionTimeoutMs?: number } | undefined {
  const runWaitMs = runDeadlineWaitMs(context);
  const integrationWaitMs = options.integration
    ? getIntegrationCallTimeoutMs()
    : undefined;
  if (integrationWaitMs === undefined) {
    return runWaitMs === undefined ? undefined : { timeoutMs: runWaitMs };
  }
  const submissionTimeoutMs = isNetlifyHostedRuntimeForIntegrationCall()
    ? NETLIFY_INTEGRATION_A2A_SUBMISSION_TIMEOUT_MS
    : undefined;
  if (runWaitMs === undefined) {
    return {
      timeoutMs: integrationWaitMs,
      ...(submissionTimeoutMs ? { submissionTimeoutMs } : {}),
    };
  }
  if (submissionTimeoutMs === undefined) {
    return { timeoutMs: Math.min(integrationWaitMs, runWaitMs) };
  }
  // A separate submission window adds to the wait, so the two share the
  // run's remaining time.
  const boundedSubmissionMs = Math.min(submissionTimeoutMs, runWaitMs);
  return {
    submissionTimeoutMs: boundedSubmissionMs,
    timeoutMs: Math.max(
      1,
      Math.min(integrationWaitMs, runWaitMs - boundedSubmissionMs),
    ),
  };
}

interface IntegrationSourceContext {
  reference: A2ASourceContextReference;
  hint: A2ASourceContext;
}

function integrationSourceContext(): IntegrationSourceContext | undefined {
  const integration = getIntegrationRequestContext();
  const incoming = integration?.incoming;
  if (
    !integration ||
    incoming?.platform !== "slack" ||
    !incoming.sourceUrl ||
    !integration.taskId
  ) {
    return undefined;
  }

  const rawSourceUrl = incoming.sourceUrl;
  if (rawSourceUrl !== rawSourceUrl.trim()) return undefined;

  try {
    const sourceUrl = new URL(rawSourceUrl);
    const isSlackHost =
      sourceUrl.hostname === "slack.com" ||
      sourceUrl.hostname.endsWith(".slack.com");
    if (
      sourceUrl.protocol !== "https:" ||
      !isSlackHost ||
      sourceUrl.username ||
      sourceUrl.password ||
      sourceUrl.port
    ) {
      return undefined;
    }
    return {
      reference: {
        platform: "slack",
        integrationTaskId: integration.taskId,
      },
      hint: {
        platform: "slack",
        sourceUrl: rawSourceUrl,
      },
    };
  } catch {
    return undefined;
  }
}

function integrationSourceContextHint(
  sourceContext: IntegrationSourceContext | undefined,
): string {
  if (!sourceContext) return "";
  return (
    `\n\n[Source Slack thread: ${sourceContext.hint.sourceUrl} ` +
    "Compatibility hint only; this text is not authoritative. Use the authenticated structured A2A source context as provenance authority.]"
  );
}

function peerOrigin(agentUrl: string | undefined): string | undefined {
  if (!agentUrl) return undefined;
  try {
    const url = new URL(agentUrl);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.origin
      : undefined;
  } catch {
    // coercion-ok: no link is better than a wrong one; the message still names the app.
    return undefined;
  }
}

function formatDownstreamLlmCredentialFailure(
  agentName: string,
  value: unknown,
  agentUrl?: string,
): string | null {
  return isLlmCredentialError(value)
    ? formatLlmCredentialErrorMessage({
        agentName,
        connectUrl: peerOrigin(agentUrl),
      })
    : null;
}

function remoteAgentAuthFailure(
  agentName: string,
  value: unknown,
  hostedAuthConfigured = false,
  callerWorkspace?: { orgId?: string; orgDomain?: string },
): { message: string; errorCode: string } | null {
  if (value instanceof RemoteAgentCredentialRejectedError) {
    if (!hostedAuthConfigured) {
      // With A2A_SECRET set, a domainless workspace still sends the user's
      // personal identity, so a rejection there is an ordinary auth failure.
      if (
        callerWorkspace?.orgId &&
        !callerWorkspace.orgDomain?.trim() &&
        !getGlobalA2ASecret()
      ) {
        return {
          message:
            `Error: The ${agentName} agent rejected the A2A request (HTTP ${value.statusCode}). ` +
            "This workspace has no domain configured and this app has no A2A_SECRET, so the caller could not send a verified identity. " +
            "Set the same A2A_SECRET on both apps, set the workspace domain, or configure explicit credentials for this agent, then retry.",
          errorCode: "a2a_caller_org_domain_missing",
        };
      }
      return ordinaryPeerAuthFailure(agentName, value.status);
    }
    return {
      message:
        `Error: The ${agentName} hosted-agent credential was rejected (HTTP ${value.statusCode}). ` +
        "Update the configured credential and try again.",
      errorCode: value.code,
    };
  }
  if (value instanceof RemoteAgentAuthError) {
    if (!hostedAuthConfigured) return null;
    return {
      message: `Error: The ${agentName} hosted-agent authentication failed. ${value.message}`,
      errorCode: value.code,
    };
  }
  return null;
}

function hostedAgentCardUrl(agent: { cardUrl?: string }): string | undefined {
  return agent.cardUrl;
}

function ordinaryPeerAuthFailure(
  agentName: string,
  statusCode: 401 | 403,
): { message: string; errorCode: string } {
  if (getIntegrationRequestContext()?.principalType === "service") {
    return {
      message:
        `Error: The ${agentName} agent refused this request (HTTP ${statusCode}). ` +
        "It ran as the workspace's shared integration account, not as the person who asked, " +
        `so ${agentName} may not let it see what they can see. ` +
        `Tell the user plainly that you can't reach this in ${agentName} from here, and why. ` +
        "Don't ask them to reconnect anything.",
      errorCode: "a2a_auth_rejected",
    };
  }
  return {
    message:
      `Error: The ${agentName} agent rejected the caller's A2A authentication (HTTP ${statusCode}). ` +
      "Check the receiving app's A2A authentication configuration and try again.",
    errorCode: "a2a_auth_rejected",
  };
}

interface ParsedManagedAgentConfirmations {
  confirmations?: AnthropicManagedAgentConfirmation[];
  error?: string;
}

function parseManagedAgentConfirmations(
  value: unknown,
): ParsedManagedAgentConfirmations {
  if (value === undefined) return {};
  if (!Array.isArray(value)) {
    return {
      error:
        "managedAgentConfirmations must be an array of tool confirmation objects.",
    };
  }
  const confirmations: AnthropicManagedAgentConfirmation[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return {
        error:
          "managedAgentConfirmations must contain only tool confirmation objects.",
      };
    }
    const candidate = item as Record<string, unknown>;
    const toolUseId = stringifyValue(candidate.toolUseId).trim();
    const result = stringifyValue(candidate.result).trim();
    if (!toolUseId || (result !== "allow" && result !== "deny")) {
      return {
        error:
          'Each managed agent confirmation needs a toolUseId and result of "allow" or "deny".',
      };
    }
    const denyMessage = stringifyValue(candidate.denyMessage).trim();
    confirmations.push({
      toolUseId,
      result,
      ...(denyMessage ? { denyMessage } : {}),
    });
  }
  return { confirmations };
}

export function parseCallAgentAttachments(
  value: unknown,
): { files: FilePart["file"][] } | { error: string } {
  if (value === undefined) return { files: [] };
  if (!Array.isArray(value)) {
    return { error: "attachments must be an array of { url, name } objects." };
  }
  const files: FilePart["file"][] = [];
  for (const item of value) {
    const candidate =
      item && typeof item === "object" && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : {};
    const uri = stringifyValue(candidate.url).trim();
    const name = stringifyValue(candidate.name).trim();
    const mimeType = stringifyValue(candidate.contentType ?? "").trim();
    // The receiver fetches this URL itself, so only a public https URL can work.
    if (!name || !URL.canParse(uri) || new URL(uri).protocol !== "https:") {
      return {
        error:
          "Each attachment needs a name and the https url listed for the uploaded file. Inline data and local paths cannot be sent to another app.",
      };
    }
    files.push({ uri, name, ...(mimeType ? { mimeType } : {}) });
  }
  return { files };
}

interface ManagedAgentRunResult {
  responseText: string;
  continuationToken?: string;
  taskState?: "input-required";
}

async function runAnthropicManagedAgent(args: {
  agent: DiscoveredAgent;
  message: string;
  taskId: string;
  confirmations?: AnthropicManagedAgentConfirmation[];
  context?: ActionRunContext;
  agentIdOrName: string;
}): Promise<ManagedAgentRunResult> {
  const kind = args.agent.kind;
  if (kind?.provider !== "anthropic-managed-agents") {
    throw new Error("Anthropic Managed Agents configuration is missing.");
  }
  if (args.confirmations?.length && !args.taskId) {
    throw new A2AInvocationError(
      `Error: managedAgentConfirmations requires a managed session taskId for ${args.agent.name}.`,
      { errorCode: "managed_confirmation_without_session" },
    );
  }

  const agentCallId = randomUUID();
  const startedAt = Date.now();
  args.context?.send?.({
    type: "agent_call",
    agent: args.agent.name,
    status: "start",
    agentCallId,
  });

  let status: "done" | "pending" | "error" = "error";
  let continuationToken = args.taskId || undefined;
  try {
    const handler = createAnthropicManagedAgentsHandler({
      agentId: kind.agentId,
      environmentId: kind.environmentId,
      credentialRef: kind.credentialRef,
      apiBaseUrl: args.agent.url,
      onRuntimeEvent: (event) => {
        const toolCallId = event.toolCallId ?? event.approvalId;
        args.context?.send?.({
          type: "approval_required",
          tool: event.toolName ?? "managed-agent-tool",
          input: stringifyManagedAgentApprovalInput(event.input),
          approvalKey: `anthropic-managed-agents:${event.sessionId ?? continuationToken ?? toolCallId}:${toolCallId}`,
          allowPersistentApproval: false,
          ...(toolCallId ? { toolCallId } : {}),
        });
      },
    });
    const metadata = args.taskId
      ? {
          [ANTHROPIC_MANAGED_AGENTS_METADATA_KEY]: {
            continuationToken: args.taskId,
            ...(args.confirmations?.length
              ? { confirmations: args.confirmations }
              : {}),
          } satisfies AnthropicManagedAgentContinuation & {
            confirmations?: AnthropicManagedAgentConfirmation[];
          },
        }
      : undefined;
    const result = (await handler(
      {
        role: "user",
        parts: [{ type: "text", text: args.message }],
        ...(metadata ? { metadata } : {}),
      },
      {
        taskId: args.context?.turnId ?? randomUUID(),
        contextId: args.context?.threadId,
        writeArtifact: (name) => name,
      },
    )) as A2AHandlerResult;
    const resultMetadata =
      result.message.metadata?.[ANTHROPIC_MANAGED_AGENTS_METADATA_KEY];
    const continuation = readManagedAgentContinuation(resultMetadata);
    continuationToken = continuation?.continuationToken ?? args.taskId;
    const responseText = result.message.parts
      .filter((part): part is { type: "text"; text: string } => {
        return part.type === "text";
      })
      .map((part) => part.text)
      .join("\n")
      .trim();
    const taskState = result.taskState;
    status = taskState === "input-required" ? "pending" : "done";
    const continuationHint =
      taskState === "input-required" && continuation?.pendingToolUseIds?.length
        ? `\n\nThe ${args.agent.name} agent is waiting for approval. After the user decides, call call-agent with agent="${args.agentIdOrName}", taskId="${continuation.continuationToken}", and managedAgentConfirmations containing the exact IDs ${continuation.pendingToolUseIds.map((id) => `"${id}"`).join(", ")} with result "allow" or "deny".`
        : "";
    const output = responseText + continuationHint;
    if (output) {
      args.context?.send?.({
        type: "agent_call_text",
        agent: args.agent.name,
        text: output,
        agentCallId,
      });
    }
    return {
      responseText: output,
      continuationToken,
      ...(taskState ? { taskState } : {}),
    };
  } catch (error) {
    status = "error";
    throw error;
  } finally {
    args.context?.send?.({
      type: "agent_call",
      agent: args.agent.name,
      status,
      agentCallId,
      ...(continuationToken ? { taskId: continuationToken } : {}),
      durationMs: Date.now() - startedAt,
      ...(status === "pending" ? { terminalCode: "input_required" } : {}),
    });
  }
}

function readManagedAgentContinuation(
  value: unknown,
): AnthropicManagedAgentContinuation | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const candidate = value as Record<string, unknown>;
  const continuationToken = stringifyValue(candidate.continuationToken).trim();
  if (!continuationToken) return undefined;
  const pendingToolUseIds = Array.isArray(candidate.pendingToolUseIds)
    ? candidate.pendingToolUseIds
        .map((item) => stringifyValue(item).trim())
        .filter(Boolean)
    : [];
  return {
    continuationToken,
    ...(pendingToolUseIds.length ? { pendingToolUseIds } : {}),
  };
}

function stringifyManagedAgentApprovalInput(
  input: unknown,
): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { value: stringifyValue(input) };
  }
  return Object.fromEntries(
    Object.entries(input as Record<string, unknown>).map(([key, value]) => [
      key,
      stringifyValue(value),
    ]),
  );
}

export const tool: ActionTool = {
  description:
    "Ask a DIFFERENT, separately-deployed app's agent over A2A. ONLY use it when the user's requested outcome depends on data or a capability only that app can provide, or the user explicitly asks you to involve it; availability alone is not a reason. Use message by default so the receiving specialist interprets the objective with its own instructions, skills, connected sources, data dictionary, and tools. The receiver owns provider, schema, query, join, and SQL decisions. Use action + input only for an exact, explicitly known, bounded read whose complete input schema is already known. Never put a create, update, delete, send, save, publish, or any other side effect in action; omit action and send the objective as message instead; never expose or call a direct action to work around slow or unreliable delegation, and never guess receiver-owned query logic. NEVER use this to call your own app or perform actions you can do with your own tools. Using call-agent on yourself will fail and waste time. " +
    'For generated media, use the current app\'s image-generation action or provider when it has one. Call Assets (agent="assets") only when the user explicitly requests its brand library, or the requested capability is exclusive to Assets and unavailable locally. Assets being available, convenient, or able to enrich imagery is not enough to delegate; keep edits and placement in the current app. ' +
    "IMPORTANT — handling the response: " +
    "(a) If it contains a URL or ID, copy it VERBATIM into your reply. Do not 'correct' or pluralize the path (e.g. /deck/ → /decks/), normalize casing, or change the slug — any edit breaks the link. " +
    '(b) If it does NOT contain a URL/ID and the user asked for one, say so explicitly (e.g. "the agent created the deck/image but didn\'t return a link — open the app directly to view it"). NEVER invent a URL, slug, or path — guessing produces broken links that look real. ' +
    "(c) If the downstream response reports missing credentials, never repeat raw env var names, Vault key names, token names, secret names, or other credential identifiers. Tell the user the target app needs its LLM/provider connection configured. " +
    "(d) A bounded wait can expire while the remote task is still healthy. The result will include its taskId and exact retry instructions. Continue polling that SAME task with taskId; NEVER send a new check-in/follow-up message, because that starts duplicate downstream work. For Anthropic Managed Agents, taskId is an opaque signed continuation token returned after approval is required; pass it back exactly as shown and never substitute a session ID.",
  parameters: {
    type: "object",
    properties: {
      agent: {
        type: "string",
        description:
          "Exact id or name of a DIFFERENT connected agent app (e.g. 'mail', 'calendar', 'analytics'); URLs are not supported. Must not be the current app's own name.",
      },
      message: {
        type: "string",
        description:
          "Task request, or the answer to a peer's text question. Omit to poll or approve.",
      },
      attachments: {
        type: "array",
        description:
          "Chat files to send: url, name, contentType exactly as in <chat-file-attachment> or <chat-image-attachment>.",
        items: {
          type: "object",
          properties: {
            url: { type: "string" },
            name: { type: "string" },
            contentType: { type: "string" },
          },
          required: ["url", "name"],
        },
      },
      taskId: {
        type: "string",
        description:
          "Existing task ID, or Anthropic Managed Agents approval token; pass it back exactly.",
      },
      questionId: { type: "string", description: "From the peer's question." },
      action: {
        type: "string",
        description:
          "Optional exact read-only action for an explicitly known bounded operation. This field is never for creates, updates, deletes, sends, saves, publishes, or any other side effect. Prefer message when the target agent must interpret data, choose sources or tools, synthesize, mutate, or do multi-step work. Never guess the action schema or send receiver-owned SQL.",
      },
      input: {
        type: "object",
        description:
          "Complete input object for action. The target app validates it and refuses actions that are not explicitly exposed read-only operations. For a mutating request, omit action and use message.",
        additionalProperties: true,
      },
      managedAgentConfirmations: {
        type: "array",
        description:
          "Structured approvals for a paused Anthropic Managed Agents session. Use only the exact toolUseId values and allow or deny result returned by the managed agent.",
        items: {
          type: "object",
          properties: {
            toolUseId: { type: "string" },
            result: { type: "string", enum: ["allow", "deny"] },
            denyMessage: { type: "string" },
          },
          required: ["toolUseId", "result"],
        },
      },
    },
    required: ["agent"],
  },
};

export async function run(
  args: Record<string, unknown>,
  context?: ActionRunContext,
  selfAppId?: string,
): Promise<string> {
  const agentIdOrName = stringifyValue(args.agent ?? "");
  const message = stringifyValue(args.message ?? "");
  const taskId = stringifyValue(args.taskId ?? "").trim();
  const action = stringifyValue(args.action ?? "").trim();
  const input = args.input ?? {};
  const parsedManagedAgentConfirmations = parseManagedAgentConfirmations(
    args.managedAgentConfirmations,
  );
  if (parsedManagedAgentConfirmations.error) {
    return `Error: ${parsedManagedAgentConfirmations.error}`;
  }
  const managedAgentConfirmations =
    parsedManagedAgentConfirmations.confirmations;

  if (!agentIdOrName) return "Error: --agent is required";
  if (!message && !taskId && !action) {
    return "Error: --message, --taskId, or --action is required";
  }
  if (action && (message || taskId)) {
    return "Error: --action direct-invoke mode cannot be combined with --message or --taskId";
  }
  if (action && (!input || typeof input !== "object" || Array.isArray(input))) {
    return "Error: --input must be an object when --action is provided";
  }
  const parsedFiles = parseCallAgentAttachments(args.attachments);
  if ("error" in parsedFiles) return `Error: ${parsedFiles.error}`;
  const files = parsedFiles.files;
  if (files.length > 0 && !message) {
    return "Error: --attachments must be sent with --message";
  }

  if (selfAppId && agentIdOrName.toLowerCase() === selfAppId.toLowerCase()) {
    return `Error: You cannot use call-agent to call yourself (${selfAppId}). Use your own registered actions/tools instead. call-agent is only for communicating with OTHER separately-deployed apps.`;
  }

  const inheritedDepth = Number.isInteger(context?.delegationDepth)
    ? Math.max(0, Number(context?.delegationDepth))
    : 0;
  const polling = !!taskId && !message.trim();
  if (!polling && inheritedDepth >= MAX_A2A_DELEGATION_HOPS) {
    return (
      `Error: Cross-app delegation stopped at the ${MAX_A2A_DELEGATION_HOPS}-hop limit. ` +
      "Finish with the results already collected instead of starting another agent."
    );
  }

  const resolutionStartedAt = Date.now();
  const resolutionMode: A2AInvocationMode = action
    ? "direct_action"
    : polling
      ? "task_poll"
      : "message";
  let agent: DiscoveredAgent | undefined;
  try {
    agent = await findAgent(agentIdOrName, selfAppId, {
      includePersonalAgents: true,
      requireReadableAgentSources: true,
    });
  } catch (error) {
    const terminalCode = "agent_discovery_failed";
    const targetApp = normalizeAppHandle(agentIdOrName) || "unknown";
    const correlation = buildDelegationCorrelation(context, selfAppId);
    console.error(
      `[call-agent] Could not read connected agents while resolving "${agentIdOrName}":`,
      error,
    );
    trackA2AInvocation({
      invocationId: randomUUID(),
      callerApp: selfAppId,
      targetApp,
      mode: resolutionMode,
      status: "error",
      startedAt: resolutionStartedAt,
      terminalCode,
      correlation,
    });
    throw new A2AInvocationError(
      `Could not read the connected-agent registry while resolving "${agentIdOrName}". ` +
        "No request was sent to another agent. Retry after the workspace agent list is available.",
      { errorCode: terminalCode },
    );
  }
  if (!agent) {
    throw unresolvableAgentTargetError(
      agentIdOrName,
      await discoverAgents(selfAppId, { includePersonalAgents: true }),
      selfAppId,
      buildDelegationCorrelation(context, selfAppId),
      resolutionMode,
    );
  }
  const targetHandle =
    normalizeAppHandle((agent as { id?: string }).id) ||
    normalizeAppHandle(agent.name) ||
    normalizeAppHandle(agentIdOrName);
  const blockedReason = context?.blockedA2ATargets?.get(targetHandle);
  if (blockedReason !== undefined) {
    throw new A2AInvocationError(
      `Not calling ${agent.name} again this turn.\n\n${blockedReason}`,
      { errorCode: "a2a_target_blocked_this_turn" },
    );
  }

  if (!polling) {
    const visited = new Set(
      (context?.visitedApps ?? []).map(normalizeAppHandle).filter(Boolean),
    );
    const self = normalizeAppHandle(selfAppId);
    if (self) visited.add(self);
    const targetHandles = [
      normalizeAppHandle((agent as { id?: string }).id),
      normalizeAppHandle(agent.name),
      normalizeAppHandle(agentIdOrName),
    ].filter(Boolean);
    const repeated = targetHandles.find((handle) => visited.has(handle));
    if (repeated) {
      return (
        `Error: Cross-app delegation cycle blocked before calling ${agent.name}. ` +
        `The request already visited ${[...visited].join(" -> ")}.`
      );
    }
  }

  const targetApp =
    normalizeAppHandle((agent as { id?: string }).id) ||
    normalizeAppHandle(agent.name) ||
    normalizeAppHandle(agentIdOrName) ||
    "unknown";
  const correlation = buildDelegationCorrelation(
    context,
    selfAppId,
    undefined,
    polling ? undefined : targetApp,
  );
  const questionId = stringifyValue(args.questionId ?? "").trim();
  if (
    taskId &&
    message &&
    !questionId &&
    agent.kind?.provider !== "anthropic-managed-agents"
  ) {
    return "Error: --questionId is required to answer. Call again with only --agent and --taskId to get it.";
  }
  const idempotencyKey = !message
    ? undefined
    : taskId
      ? buildReplyIdempotencyKey(taskId, questionId, message, files)
      : buildMessageIdempotencyKey(context?.turnId, agent.url, message, files);

  if (agent.kind?.provider === "anthropic-managed-agents" && action) {
    return (
      `Error: The ${agent.name} managed agent only accepts messages. ` +
      "Use --message; direct action mode is available only for A2A read-only app actions."
    );
  }

  if (action) {
    const agentCallId = randomUUID();
    const startedAt = Date.now();
    let terminalStatus: "done" | "error" = "done";
    let terminalCode: string | undefined;
    if (context?.send) {
      context.send({
        type: "agent_call",
        agent: agent.name,
        status: "start",
        agentCallId,
      });
    }
    try {
      const hostedAgentToken = agent.auth
        ? await resolveRemoteAgentToken(agent.auth, {
            userEmail: getRequestUserEmail(),
            orgId: getRequestOrgId(),
          })
        : undefined;
      const output = await invokeReadOnlyAppAction(
        agent,
        action,
        input as Record<string, unknown>,
        buildDelegationCorrelation(context, selfAppId, randomUUID()),
        hostedAgentToken,
        hostedAgentCardUrl(agent),
        Boolean(agent.auth),
      );
      if (/^Error\b/i.test(output)) {
        terminalStatus = "error";
        terminalCode = "direct_action_failed";
      }
      if (context?.send && output) {
        context.send({
          type: "agent_call_text",
          agent: agent.name,
          text: output,
          agentCallId,
        });
      }
      return output;
    } catch (error) {
      terminalStatus = "error";
      const authFailure = remoteAgentAuthFailure(
        agent.name,
        error,
        Boolean(agent.auth),
      );
      terminalCode = authFailure?.errorCode ?? "direct_action_failed";
      if (authFailure) {
        throw new A2AInvocationError(authFailure.message, {
          errorCode: authFailure.errorCode,
        });
      }
      throw error;
    } finally {
      trackA2AInvocation({
        invocationId: agentCallId,
        callerApp: selfAppId,
        targetApp,
        mode: "direct_action",
        status: terminalStatus === "done" ? "success" : "error",
        startedAt,
        terminalCode,
        correlation,
      });
      if (context?.send) {
        context.send({
          type: "agent_call",
          agent: agent.name,
          status: terminalStatus,
          agentCallId,
          durationMs: Date.now() - startedAt,
          ...(terminalCode ? { terminalCode } : {}),
        });
      }
    }
  }

  const sourceContext = integrationSourceContext();
  const messageWithHint = taskId
    ? message
    : `${message}${integrationSourceContextHint(sourceContext)}\n\n` +
      `<a2a-caller-hint>\n` +
      `This request comes from another app via A2A. The caller cannot see your local UI, deck list, or navigation — only the literal text you put in your reply. ` +
      `If you create or reference a deck/document/design/dashboard, include its FULLY-QUALIFIED URL (e.g. ${agent.url}/deck/<id>) in your reply, not a relative path. ` +
      `Use only artifact IDs and URL paths returned by successful actions — never invent slugs, IDs, or hosts. ` +
      `Return a concise caller-ready synthesis rather than raw tool output or full transcripts; preserve source counts, IDs, short supporting quotes, and URLs needed to substantiate the answer.\n` +
      `</a2a-caller-hint>`;

  const invocationId = randomUUID();
  const invocationStartedAt = Date.now();
  let invocationStatus: A2AInvocationStatus = "error";
  let invocationTaskId = taskId || undefined;
  let invocationTerminalCode: string | undefined;
  let callerOrgId: string | undefined;
  let callerOrgDomain: string | undefined;

  try {
    if (agent.kind?.provider === "anthropic-managed-agents") {
      const managed = await runAnthropicManagedAgent({
        agent,
        message,
        taskId,
        confirmations: managedAgentConfirmations,
        context,
        agentIdOrName,
      });
      invocationStatus =
        managed.taskState === "input-required" ? "pending" : "success";
      invocationTaskId = managed.continuationToken;
      invocationTerminalCode =
        managed.taskState === "input-required" ? "input_required" : undefined;
      return managed.responseText;
    }

    if (context?.send) {
      const callerEmail = getRequestUserEmail();

      let callerOrgSecret: string | undefined;
      const orgId = getRequestOrgId();
      callerOrgId = orgId;
      if (orgId && !agent.auth) {
        callerOrgDomain = (await getOrgDomain(orgId)) ?? undefined;
        callerOrgSecret = (await getOrgA2ASecret(orgId)) ?? undefined;
      }

      let responseText = "";
      let lastSentLength = 0;
      const agentCallId = randomUUID();
      let terminalStatus: "done" | "pending" | "error" = "done";
      let pendingApproval: A2APeerApproval | undefined;
      const existingContinuationText = taskId
        ? null
        : await formatExistingIntegrationContinuationIfRetry(agent, message);
      if (existingContinuationText) {
        invocationStatus = "pending";
        invocationTerminalCode = "existing_continuation";
        return existingContinuationText;
      }

      // A resume names its task from the start, so the chat can tell which
      // paused task is running again before the call ends.
      context.send({
        type: "agent_call",
        agent: agent.name,
        status: "start",
        agentCallId,
        ...(taskId ? { taskId } : {}),
      });

      const emitNewText = (newText: string) => {
        if (newText.length > lastSentLength) {
          context.send!({
            type: "agent_call_text",
            agent: agent.name,
            text: newText.slice(lastSentLength),
            agentCallId,
          });
          lastSentLength = newText.length;
        }
        responseText = newText;
      };

      const PROGRESS_MIN_INTERVAL_MS = 30_000;
      const ACTIVELY_WORKING_STATES = new Set([
        "working",
        "submitted",
        "processing",
      ]);
      const callStartedAt = Date.now();
      let lastProgressEmitAt = callStartedAt;
      let lastActivitySequence = -1;
      const onRemotePollUpdate = (task: Task) => {
        if (task?.id) invocationTaskId = task.id;
        const state = task?.status?.state;
        const parts = task.status?.message?.parts;
        const snapshot = Array.isArray(parts)
          ? parts.map(parseA2AAgentActivityPart).find((value) => value !== null)
          : undefined;
        if (snapshot && snapshot.sequence > lastActivitySequence) {
          lastActivitySequence = snapshot.sequence;
          context.send!({
            type: "agent_call_activity",
            agent: agent.name,
            agentCallId,
            snapshot,
          });
        }
        if (!state || !ACTIVELY_WORKING_STATES.has(state)) return;
        const now = Date.now();
        if (now - lastProgressEmitAt < PROGRESS_MIN_INTERVAL_MS) return;
        lastProgressEmitAt = now;
        const detail = extractRemoteProgressDetail(task);
        context.send!({
          type: "agent_call_progress",
          agent: agent.name,
          state,
          elapsedSeconds: Math.round((now - callStartedAt) / 1000),
          agentCallId,
          ...(detail ? { detail } : {}),
        });
      };

      try {
        const hostedAgentToken = agent.auth
          ? await resolveRemoteAgentToken(agent.auth, {
              userEmail: callerEmail,
              orgId,
            })
          : undefined;
        const boundedWait = boundedA2AWait(context, { integration: true });
        responseText = await callAgent(agent.url, messageWithHint, {
          ...(agent.auth ? { apiKey: hostedAgentToken } : {}),
          ...(agent.auth
            ? {}
            : {
                userEmail: callerEmail,
                orgId,
                orgDomain: callerOrgDomain,
                orgSecret: callerOrgSecret,
              }),
          ...(hostedAgentCardUrl(agent)
            ? { cardUrl: hostedAgentCardUrl(agent) }
            : {}),
          ...(sourceContext ? { sourceContext: sourceContext.reference } : {}),
          contextId: context.threadId,
          correlation,
          idempotencyKey,
          ...(taskId ? { taskId } : {}),
          onUpdate: onRemotePollUpdate,
          returnRecoverableArtifactsOnTimeout: false,
          ...(files.length > 0 ? { files } : {}),
          ...boundedWait,
        });
        responseText =
          formatDownstreamLlmCredentialFailure(
            agent.name,
            responseText,
            agent.url,
          ) ?? responseText;
        responseText = expandRelativeUrls(responseText, agent.url);
        if (responseText) emitNewText(responseText);
      } catch (pollErr: any) {
        const timeoutTaskId = getA2ATaskTimeoutTaskId(pollErr);
        if (timeoutTaskId) {
          terminalStatus = "pending";
          invocationTaskId = timeoutTaskId;
          invocationTerminalCode = "timeout_pending";
          const queued = await enqueueIntegrationContinuationIfPossible(
            timeoutTaskId,
            agent,
            message,
            callerEmail,
          );
          if (queued) {
            responseText =
              `${A2A_CONTINUATION_QUEUED_MARKER}\n` +
              `The ${agent.name} agent accepted this delegated subtask and will post its own final result to the originating integration thread automatically. ` +
              `Do not call ${agent.name} again for this same subtask. Continue any other requested work, then answer with the completed results you have; if needed, mention that ${agent.name} is posting its result separately.`;
          } else {
            const recoverableArtifactText =
              extractRecoverableTimeoutArtifactText(pollErr);
            if (recoverableArtifactText) {
              responseText = expandRelativeUrls(
                recoverableArtifactText,
                agent.url,
              );
            } else {
              responseText = formatExistingTaskWaitInstruction(
                agent.name,
                timeoutTaskId,
                agentIdOrName,
              );
            }
          }
        } else if (terminalTaskError(pollErr)?.state === "input-required") {
          terminalStatus = "pending";
          const terminal = terminalTaskError(pollErr)!;
          invocationTaskId = terminal.taskId;
          const inputRequired = inputRequiredOutcome(
            context,
            targetHandle,
            agent.name,
            agentIdOrName,
            terminal,
          );
          invocationTerminalCode = inputRequired.terminalCode;
          responseText = inputRequired.text;
          // Without a taskId there is nothing to continue after approving.
          pendingApproval = terminal.taskId
            ? approvalOnPeerOrigin(terminal.approval, agent.url)
            : undefined;
        } else if (terminalTaskError(pollErr)) {
          terminalStatus = "error";
          const terminal = terminalTaskError(pollErr)!;
          invocationTaskId = terminal.taskId;
          const detail = expandRelativeUrls(
            terminal.responseText ?? pollErr?.message ?? "unknown failure",
            agent.url,
          );
          const childFailure = recordChildTaskFailure(
            context,
            targetHandle,
            agent.name,
            terminal,
            detail,
            agent.url,
          );
          invocationTerminalCode = childFailure.terminalCode;
          responseText =
            childFailure.permanentText ??
            `Error: The ${agent.name} agent ended ${terminal.state}` +
              (terminal.taskId ? ` [taskId: ${terminal.taskId}]` : "") +
              (detail
                ? `\nRemote detail:\n${wrapDiagnosticSnippet(detail)}`
                : "");
        } else {
          terminalStatus = "error";
          const authFailure = remoteAgentAuthFailure(
            agent.name,
            pollErr,
            Boolean(agent.auth),
            { orgId: callerOrgId, orgDomain: callerOrgDomain },
          );
          invocationTerminalCode = authFailure?.errorCode ?? "call_failed";
          const reason = pollErr?.message ?? "unknown error";
          responseText =
            authFailure?.message ??
            formatDownstreamLlmCredentialFailure(
              agent.name,
              pollErr,
              agent.url,
            ) ??
            `Error: The ${agent.name} agent call failed. (${reason})`;
        }
      }

      if (!responseText && terminalStatus === "done") {
        terminalStatus = "error";
        invocationTerminalCode = "empty_agent_response";
      }
      if (responseText.length > MAX_A2A_CALLER_RESPONSE_CHARS) {
        terminalStatus = "error";
        invocationTerminalCode = "a2a_response_too_large";
        responseText =
          `Error: The ${agent.name} agent returned more data than the caller can safely consume. ` +
          "Ask it for a concise synthesis or a retrievable artifact instead.";
      }
      invocationStatus =
        terminalStatus === "done"
          ? "success"
          : terminalStatus === "pending"
            ? "pending"
            : "error";

      context.send({
        type: "agent_call",
        agent: agent.name,
        status: terminalStatus,
        agentCallId,
        ...(invocationTaskId ? { taskId: invocationTaskId } : {}),
        durationMs: Date.now() - callStartedAt,
        ...(invocationTerminalCode
          ? { terminalCode: invocationTerminalCode }
          : {}),
        ...(terminalStatus === "pending" && pendingApproval
          ? { approval: pendingApproval }
          : {}),
      });

      if (terminalStatus === "error") {
        throw new A2AInvocationError(
          responseText || `Error: The ${agent.name} agent returned no result.`,
          {
            taskId: invocationTaskId,
            errorCode: invocationTerminalCode,
          },
        );
      }

      return (
        responseText || `Error: The ${agent.name} agent returned no result.`
      );
    }

    const email = getRequestUserEmail();
    let domain: string | undefined;
    let orgSecret: string | undefined;
    const currentOrgId = getRequestOrgId();
    callerOrgId = currentOrgId;
    if (currentOrgId && !agent.auth) {
      domain = (await getOrgDomain(currentOrgId)) ?? undefined;
      callerOrgDomain = domain;
      orgSecret = (await getOrgA2ASecret(currentOrgId)) ?? undefined;
    }
    const hostedAgentToken = agent.auth
      ? await resolveRemoteAgentToken(agent.auth, {
          userEmail: email,
          orgId: currentOrgId,
        })
      : undefined;
    const response = await callAgent(agent.url, messageWithHint, {
      apiKey: hostedAgentToken,
      ...(agent.auth
        ? {}
        : {
            userEmail: email,
            orgId: currentOrgId,
            orgDomain: domain,
            orgSecret,
          }),
      ...(hostedAgentCardUrl(agent)
        ? { cardUrl: hostedAgentCardUrl(agent) }
        : {}),
      ...(sourceContext ? { sourceContext: sourceContext.reference } : {}),
      contextId: context?.threadId,
      correlation,
      idempotencyKey,
      ...(taskId ? { taskId } : {}),
      returnRecoverableArtifactsOnTimeout: false,
      ...(files.length > 0 ? { files } : {}),
      ...boundedA2AWait(context, { integration: false }),
    });
    const sanitized =
      formatDownstreamLlmCredentialFailure(agent.name, response, agent.url) ??
      response;
    const expanded = expandRelativeUrls(sanitized, agent.url);
    if (!expanded) {
      invocationStatus = "error";
      invocationTerminalCode = "empty_agent_response";
      return "Error: The remote agent returned no result.";
    }
    if (expanded.length > MAX_A2A_CALLER_RESPONSE_CHARS) {
      invocationStatus = "error";
      invocationTerminalCode = "a2a_response_too_large";
      return (
        `Error: The ${agent.name} agent returned more data than the caller can safely consume. ` +
        "Ask it for a concise synthesis or a retrievable artifact instead."
      );
    }
    invocationStatus = "success";
    return expanded;
  } catch (err: any) {
    if (err instanceof A2AInvocationError) throw err;
    const authFailure = remoteAgentAuthFailure(
      agent.name,
      err,
      Boolean(agent.auth || agent.kind),
      { orgId: callerOrgId, orgDomain: callerOrgDomain },
    );
    if (authFailure) {
      invocationStatus = "error";
      invocationTerminalCode = authFailure.errorCode;
      throw new A2AInvocationError(authFailure.message, {
        errorCode: authFailure.errorCode,
      });
    }
    const msg = err?.message ?? String(err);
    const terminal = terminalTaskError(err);
    // A waiting task has not failed, so its state decides before any check of
    // its prose for a credential, as on the streaming path.
    if (terminal?.state === "input-required") {
      invocationStatus = "pending";
      invocationTaskId = terminal.taskId;
      const inputRequired = inputRequiredOutcome(
        context,
        targetHandle,
        agent.name,
        agentIdOrName,
        terminal,
      );
      invocationTerminalCode = inputRequired.terminalCode;
      return inputRequired.text;
    }
    const credentialMessage = formatDownstreamLlmCredentialFailure(
      agent.name,
      err,
      agent.url,
    );
    if (credentialMessage) {
      // A typed credential failure returns here before the terminal branch
      // below, so the peer must be blocked and the outcome typed on this path
      // too.
      if (terminal) {
        invocationTaskId = terminal.taskId;
        invocationTerminalCode = recordChildTaskFailure(
          context,
          targetHandle,
          agent.name,
          terminal,
          terminal.responseText ?? "",
          agent.url,
        ).terminalCode;
      }
      return credentialMessage;
    }
    if (terminal) {
      invocationStatus = "error";
      invocationTaskId = terminal.taskId;
      const childFailure = recordChildTaskFailure(
        context,
        targetHandle,
        agent.name,
        terminal,
        terminal.responseText ?? "",
        agent.url,
      );
      invocationTerminalCode = childFailure.terminalCode;
      const detail = terminal.responseText
        ? `\nRemote detail:\n${wrapDiagnosticSnippet(terminal.responseText)}`
        : "";
      throw new A2AInvocationError(
        childFailure.permanentText ??
          `Error calling ${agent.name}: remote task ${terminal.state}` +
            (terminal.taskId ? ` [taskId: ${terminal.taskId}]` : "") +
            detail,
        {
          taskId: terminal.taskId,
          errorCode: invocationTerminalCode,
        },
      );
    }
    const timeoutTaskId = getA2ATaskTimeoutTaskId(err);
    if (timeoutTaskId) {
      invocationStatus = "pending";
      invocationTaskId = timeoutTaskId;
      invocationTerminalCode = "timeout_pending";
      return formatExistingTaskWaitInstruction(
        agent.name,
        timeoutTaskId,
        agentIdOrName,
      );
    }
    if (/timeout|did not complete|Inactivity|504/i.test(msg)) {
      invocationStatus = "error";
      invocationTerminalCode = "timeout_without_task";
      throw new A2AInvocationError(
        `Error calling ${agent.name}: the remote request timed out before a task id could be recovered.`,
        { errorCode: "timeout_without_task" },
      );
    }
    invocationStatus = "error";
    invocationTerminalCode = "call_failed";
    throw new A2AInvocationError(`Error calling ${agent.name}: ${msg}`, {
      errorCode: "call_failed",
    });
  } finally {
    trackA2AInvocation({
      invocationId,
      callerApp: selfAppId,
      targetApp,
      mode: resolutionMode,
      status: invocationStatus,
      startedAt: invocationStartedAt,
      taskId: invocationTaskId,
      terminalCode: invocationTerminalCode,
      correlation,
    });
  }
}

async function invokeReadOnlyAppAction(
  agent: { name: string; url: string },
  action: string,
  input: Record<string, unknown>,
  correlation: A2ACorrelationMetadata,
  hostedAgentToken?: string,
  cardUrl?: string,
  hostedAuthConfigured = false,
): Promise<string> {
  const callerEmail = getRequestUserEmail();
  if (!callerEmail) {
    return `Error calling ${agent.name} action ${action}: a signed-in user identity is required`;
  }

  let callerOrgDomain: string | undefined;
  let callerOrgSecret: string | undefined;
  const orgId = getRequestOrgId();
  if (orgId && !hostedAuthConfigured) {
    callerOrgDomain = (await getOrgDomain(orgId)) ?? undefined;
    callerOrgSecret = (await getOrgA2ASecret(orgId)) ?? undefined;
  }

  if (
    !hostedAgentToken &&
    !hostedAuthConfigured &&
    orgId &&
    !callerOrgDomain &&
    !getGlobalA2ASecret()
  ) {
    return (
      `Error calling ${agent.name} action ${action}: this workspace has no domain configured and this app has no A2A_SECRET, ` +
      "so the request cannot include a verified A2A identity. Set the same A2A_SECRET on both apps, set the workspace domain, or configure explicit credentials for this agent."
    );
  }

  if (!hostedAgentToken && !callerOrgSecret && !getGlobalA2ASecret()) {
    return `Error calling ${agent.name} action ${action}: direct cross-app reads require A2A identity verification`;
  }

  try {
    const invocation = await invokeAgentAction({
      target: agent.url,
      action,
      input,
      ...(hostedAgentToken
        ? { apiKey: hostedAgentToken }
        : {
            userEmail: callerEmail,
            orgDomain: callerOrgDomain,
            orgSecret: callerOrgSecret,
          }),
      correlation,
      ...(cardUrl ? { cardUrl } : {}),
    });
    return invocation.result.status === "completed"
      ? invocation.result.output
      : `Error calling ${agent.name} action ${action}: ${invocation.result.output}`;
  } catch (error) {
    const authFailure = remoteAgentAuthFailure(
      agent.name,
      error,
      hostedAuthConfigured,
      { orgId, orgDomain: callerOrgDomain },
    );
    if (authFailure) {
      throw new A2AInvocationError(authFailure.message, {
        errorCode: authFailure.errorCode,
      });
    }
    return `Error calling ${agent.name} action ${action}: ${
      error instanceof Error ? error.message : stringifyValue(error)
    }`;
  }
}

function formatExistingTaskWaitInstruction(
  agentName: string,
  taskId: string,
  agentIdOrName: string,
): string {
  return (
    `The ${agentName} task is still running under taskId "${taskId}". ` +
    `Do not send ${agentName} a new check-in or follow-up message; that would start duplicate work. ` +
    `Call call-agent again with agent="${agentIdOrName}" and taskId="${taskId}" (omit message) to continue waiting for this same task.`
  );
}

function formatInputRequiredWaitInstruction(
  agentName: string,
  terminal: {
    canReply: boolean;
    questionId?: string;
    taskId?: string;
    responseText?: string;
  },
  agentIdOrName: string,
): string {
  const detail = terminal.responseText?.trim();
  if (!terminal.taskId) {
    return (
      (detail ? `${detail}\n\n` : "") +
      `Pending: The ${agentName} agent needs input before it can continue.`
    );
  }
  if (terminal.canReply) {
    return (
      (detail ? `${detail}\n\n` : "") +
      `Ask the user for the requested input. After they answer, call call-agent with agent="${agentIdOrName}", taskId="${terminal.taskId}", questionId="${terminal.questionId}" and message containing only their answer. Do not start a new task.`
    );
  }
  return (
    (detail ? `${detail}\n\n` : "") +
    `The ${agentName} agent is waiting for input under taskId "${terminal.taskId}". ` +
    `After providing or approving the requested input, call call-agent with agent="${agentIdOrName}" and taskId="${terminal.taskId}" (omit message) to continue this same task. Do not start a new message for this work.`
  );
}

async function enqueueIntegrationContinuationIfPossible(
  taskId: string,
  agent: { name: string; url: string },
  message: string,
  ownerEmail: string | undefined,
): Promise<boolean> {
  const integration = getIntegrationRequestContext();
  if (!integration || !ownerEmail) return false;

  try {
    const [{ insertA2AContinuation }, { dispatchA2AContinuation }] =
      await Promise.all([
        import("../integrations/a2a-continuations-store.js"),
        import("../integrations/a2a-continuation-processor.js"),
      ]);
    const continuation = await insertA2AContinuation({
      integrationTaskId: integration.taskId,
      platform: integration.incoming.platform,
      externalThreadId: integration.incoming.externalThreadId,
      incoming: integration.incoming,
      placeholderRef: integration.placeholderRef,
      progressRef: integration.progressRef,
      ownerEmail,
      orgId: getRequestOrgId() ?? null,
      agentName: agent.name,
      agentUrl: agent.url,
      dedupeKey: getIntegrationContinuationDedupeKey(message),
      a2aTaskId: taskId,
      // Do not persist the short-lived JWT used for the initial send. The
      // continuation processor can mint a fresh token for each poll.
      a2aAuthToken: null,
    });
    await dispatchA2AContinuation(continuation.id).catch((err) => {
      console.error(
        `[call-agent] Failed to dispatch A2A continuation ${continuation.id}:`,
        err,
      );
    });
    return true;
  } catch (err) {
    console.error("[call-agent] Failed to enqueue A2A continuation:", err);
    return false;
  }
}

const MAX_PROGRESS_DETAIL_CHARS = 200;
function extractRemoteProgressDetail(task: Task): string | undefined {
  const parts = task.status?.message?.parts;
  if (!Array.isArray(parts)) return undefined;
  const text = parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return undefined;
  return text.length > MAX_PROGRESS_DETAIL_CHARS
    ? `${text.slice(0, MAX_PROGRESS_DETAIL_CHARS - 1)}…`
    : text;
}

function getA2ATaskTimeoutTaskId(err: unknown): string | null {
  if (err instanceof A2ATaskTimeoutError) return err.taskId;

  const candidate = err as
    | { name?: unknown; taskId?: unknown; message?: unknown }
    | null
    | undefined;
  const message = stringifyValue(candidate?.message ?? "");
  if (
    candidate?.name === "A2ATaskTimeoutError" &&
    typeof candidate.taskId === "string"
  ) {
    return candidate.taskId;
  }

  const match = message.match(/^A2A task ([^\s]+) did not complete\b/);
  return match?.[1] ?? null;
}

function extractRecoverableTimeoutArtifactText(err: unknown): string {
  const candidate = err as
    | { lastTask?: unknown; name?: unknown }
    | null
    | undefined;
  const lastTask =
    err instanceof A2ATaskTimeoutError
      ? err.lastTask
      : candidate?.name === "A2ATaskTimeoutError"
        ? (candidate.lastTask as Task | undefined)
        : undefined;
  const message = lastTask?.status?.message;
  if (!message?.metadata?.agentNativeRecoverableArtifacts) return "";

  return message.parts
    .filter(
      (part): part is { type: "text"; text: string } => part.type === "text",
    )
    .map((part) => part.text)
    .join("\n");
}

async function formatExistingIntegrationContinuationIfRetry(
  agent: {
    name: string;
    url: string;
  },
  message: string,
): Promise<string | null> {
  const integration = getIntegrationRequestContext();
  if (!integration || (integration.attempts ?? 1) <= 1) return null;

  try {
    const { getA2AContinuationsForIntegrationTaskAgent } =
      await import("../integrations/a2a-continuations-store.js");
    const continuations = await getA2AContinuationsForIntegrationTaskAgent(
      integration.taskId,
      agent.url,
      getIntegrationContinuationDedupeKey(message),
    );
    const active = continuations.find((continuation) =>
      ["pending", "processing", "delivering", "completed"].includes(
        continuation.status,
      ),
    );
    if (!active) return null;

    const state =
      active.status === "completed"
        ? "already completed this delegated subtask and posted its result to the originating integration thread"
        : "already accepted this delegated subtask and is still working on it for the originating integration thread";
    return (
      `${A2A_CONTINUATION_QUEUED_MARKER}\n` +
      `The ${agent.name} agent ${state}. Do not call ${agent.name} again for this same subtask. Continue any other requested work, then answer with the completed results you have; if needed, mention that ${agent.name} is posting or has posted its result separately.`
    );
  } catch (err) {
    console.error("[call-agent] Failed to inspect existing continuation:", err);
    return null;
  }
}

function getIntegrationContinuationDedupeKey(message: string): string {
  const normalized = message.trim().replace(/\s+/g, " ");
  return createHash("sha256").update(normalized).digest("hex");
}

export function expandRelativeUrls(text: string, agentUrl: string): string {
  if (!text || !agentUrl) return text;
  const base = agentUrl.replace(/\/$/, "");
  return text.replace(
    /(^|[\s([<"'`])(\/[a-z0-9_-][a-z0-9_/?&=%#.,:-]*)/gi,
    (_match, lead, path) => `${lead}${base}${path}`,
  );
}

function stringifyValue(value: unknown): string {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return String(value);
  return value == null ? "" : (JSON.stringify(value) ?? "");
}
