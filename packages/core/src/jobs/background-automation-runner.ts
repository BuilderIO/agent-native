import { collectFinalResponseTextFromAgentEvents } from "../a2a/response-text.js";
import { type ActionAutomationContext, type ActionCaller } from "../action.js";
import {
  CREDENTIAL_STORE_UNAVAILABLE_ERROR_CODE,
  LLM_MISSING_CREDENTIALS_ERROR_CODE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
} from "../agent/engine/credential-errors.js";
import { automationUsageOrgId } from "../agent/engine/credential-owner.js";
import {
  getStoredModelForEngine,
  isResolvedEngineUsableForRequest,
  normalizeModelForEngine,
  resolveEngine,
} from "../agent/engine/index.js";
import { resolveMainChatMaxOutputTokens } from "../agent/engine/output-tokens.js";
import { overlayCompletedExecutionStepOutcomes } from "../agent/engine/tool-call-journal-seed.js";
import type { AgentEngine, EngineMessage } from "../agent/engine/types.js";
import {
  currentExecutionFence,
  StaleExecutionFenceError,
} from "../agent/execution-fence.js";
import {
  actionsToEngineTools,
  filterInitialEngineTools,
  resolveOwnerEngineApiKey,
  runAgentLoop,
  appendAgentLoopContinuation,
  filterActionsByAllowedNames,
  normalizeAgentActionSurfaceResolution,
  type ActionEntry,
  type ResolvedOwnerApiKey,
  type AgentActionSurfaceDetails,
  type AgentActionSurfaceResolution,
} from "../agent/production-agent.js";
import { foldReapedRunIntoThread } from "../agent/reaped-run-thread.js";
import {
  AgentLoopAbortedError,
  runAgentLoopDirectWithSoftTimeout,
} from "../agent/run-loop-with-resume.js";
import {
  abortRun,
  resolveBackgroundAutomationSoftTimeoutMs,
  resolveBackgroundRunHardTimeoutMs,
  startRun,
  type ActiveRun,
} from "../agent/run-manager.js";
import {
  claimBackgroundRun,
  beginAgentExecutionStep,
  completeAgentExecutionStep,
  markAgentExecutionStepDispatched,
  insertRun,
  tryClaimRunSlot,
  retryRunThreadProjection,
  releaseBackgroundRunBeforeStart,
  type AgentExecutionStepIntent,
} from "../agent/run-store.js";
import { buildAssistantMessageFromRunJournal } from "../agent/run-thread-projector.js";
import {
  buildCurrentTimeUserContext,
  buildRuntimeContextPrompt,
} from "../agent/runtime-context.js";
import {
  buildAssistantMessage,
  buildUserMessage,
  extractThreadMeta,
  foldAssistantTurn,
  upsertUserMessage,
  threadDataToEngineMessages,
  threadMessageTextForEngine,
} from "../agent/thread-data-builder.js";
import {
  classifyToolCallJournal,
  buildResumeJournalNote,
  toolCallInputFingerprint,
} from "../agent/tool-call-journal.js";
import { attachToolSearch } from "../agent/tool-search.js";
import type { AgentChatEvent } from "../agent/types.js";
import { BACKGROUND_AUTOMATION_SOFT_TIMEOUT_HEADROOM_MS } from "../app-config/run-lifecycle-invariants.js";
import {
  automationRunScopeContext,
  lookupOwnerAccount,
  resolveAutomationExecutionIdentity,
  type AutomationExecutionIdentity,
} from "../automations/service.js";
import {
  createThread,
  getThread,
  updateThreadData,
  withThreadDataLock,
} from "../chat-threads/store.js";
import { withDbExec, type DbExec } from "../db/client.js";
import { isTransientDatabaseError } from "../db/errors.js";
import { automationOutcomeMessagesForUser } from "../localization/automation-outcome-messages.js";
import { automationRecoveryMessagesForLocale } from "../localization/automation-recovery-messages.js";
import { isFrameworkRuntimeAction } from "../mcp/action-eligibility.js";
import { queryOrgMembers } from "../org/context.js";
import {
  organizationIdFromResourceOwner,
  SHARED_OWNER,
  type Resource,
} from "../resources/store.js";
import { captureError } from "../server/capture-error.js";
import {
  BuilderCredentialLookupError,
  CredentialStoreUnavailableError,
} from "../server/credential-provider.js";
import {
  runWithRequestContext,
  type RequestContext,
} from "../server/request-context.js";
import { normalizeReasoningEffortForRequest } from "../shared/reasoning-effort.js";
import automationNoOpAction, {
  AUTOMATION_NO_OP_TOOL,
  automationNoOpSchema,
} from "./actions/automation-no-op.js";
import {
  applyAutomationFailure,
  automationOwnerKind,
  classifyAutomationFailure,
  CONFIG_INVALID_ERROR_CODE,
  CONNECTION_REQUIRED_ERROR_CODE,
  MISSING_TOOLS_ERROR_CODE,
  OWNER_MISSING_ERROR_CODE,
  pausedMessage,
  withDeliveryNote,
  type AutomationFailure,
} from "./automation-outcome.js";
import {
  AutomationRecoveryProjectionDeferredError,
  AutomationRecoveryStorageError,
  deliveryNoteForEvents,
  readAutomationRecoveryEvents,
  readAutomationRunDeliveryNote,
  withAutomationRecoveryStorage,
  type AutomationResume,
} from "./automation-recovery.js";
import {
  automationRunTerminalError,
  type AutomationTerminalEvent,
} from "./automation-terminal-error.js";
import {
  automationWorkFailureCode,
  findUnknownAutomationWrite,
  inspectAutomationWork,
} from "./automation-work-evidence.js";
import { effectiveTimezone } from "./cron.js";
import {
  recoveredFactoryOwnerOrgId,
  type JobFrontmatter,
} from "./frontmatter.js";
import {
  getJobRunner,
  type JobRunnerContext,
  type JobRunnerResult,
} from "./job-runner.js";
import { automationRunOwnership } from "./run-history-ownership.js";
import {
  attachAutomationRunThread,
  AutomationRunHistoryClaimLostError,
  finishAutomationRun,
  startAutomationRun,
  type StartAutomationRunOptions,
} from "./run-history.js";
import { AutomationSchedulerLeaseLostError } from "./scheduler-health.js";

export const BACKGROUND_RUN_HARD_TIMEOUT_MS = 10 * 60_000;

export class BackgroundAutomationRunError extends Error {
  readonly errorCode: string;
  readonly deliveryNote?: string;
  constructor(
    message: string,
    errorCode: string,
    deliveryNote?: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "BackgroundAutomationRunError";
    this.errorCode = errorCode;
    this.deliveryNote = deliveryNote;
  }
}

export interface BackgroundAutomationContext {
  name: string;
  meta: JobFrontmatter;
  body: string;
  resource: Resource;
}

export interface BackgroundAutomationDeps {
  getActions: (
    automation?: BackgroundAutomationContext,
  ) => Record<string, ActionEntry> | Promise<Record<string, ActionEntry>>;
  getSystemPrompt: (owner: string) => Promise<string>;
  getWorkspaceAppContext?: (input: {
    request: string;
    ownerEmail: string;
    orgId?: string;
    appId?: string;
    workspaceAppsEnabled: boolean;
  }) => Promise<string>;
  getInitialToolNames?: (
    automation?: BackgroundAutomationContext,
  ) => string[] | undefined;
  /**
   * The app's `resolveActionSurface`, applied to the tools a saved automation
   * can discover and call. An allowlist withholds every other tool for the whole run,
   * including after lazy `tool-search`.
   */
  resolveActionSurface?: (
    details: AgentActionSurfaceDetails,
  ) => AgentActionSurfaceResolution | Promise<AgentActionSurfaceResolution>;
  engine?: AgentEngine;
  apiKey?: string;
  model?: string;
  appId?: string;
}

/** The run an automation started, filled in as soon as it has one. */
interface AutomationRunRef {
  current: string | null;
  threadId?: string;
  completionCallbackStarted?: boolean;
}

export interface BackgroundAutomationRunOptions {
  resume?: AutomationResume;
  automation: BackgroundAutomationContext;
  ownerEmail: string;
  orgId?: string;
  prompt: string;
  threadTitle: string;
  runIdPrefix: string;
  usageLabel: string;
  usageRefId?: string;
  requestContext?: Omit<RequestContext, "userEmail" | "orgId">;
  actionCaller?: ActionCaller;
  actionAutomation?: ActionAutomationContext;
  historyId?: string;
  assertCanStart?: () => Promise<void>;
  hardTimeoutMs?: number;
  hardDeadlineAt?: number;
  noProgressTimeoutMs?: number;
  backgroundNoProgressTimeoutMs?: number;
  /** A run the owner asked for: it records its cause but never pauses the automation. */
  manual?: boolean;
  /** The event this run handles; retries of one event move the streak once. */
  eventId?: string;
}

interface BackgroundAutomationRunOutput {
  responseText: string;
  runId: string;
}

export type BackgroundAutomationRunResult = BackgroundAutomationRunOutput &
  ({ status: "success" } | { status: "skipped"; reason: string });

/**
 * `owner_missing` is permanent (the user or membership is gone);
 * Permanent lookup errors are `config_invalid`, not evidence that the owner
 * is gone. Transient failures and untracked execution remain retryable.
 */
export type AutomationIdentityFailureCode =
  | typeof OWNER_MISSING_ERROR_CODE
  | "owner_unverifiable"
  | typeof CONFIG_INVALID_ERROR_CODE;

export type AutomationIdentityValidation =
  | { ok: true }
  | {
      ok: false;
      reason: string;
      code: AutomationIdentityFailureCode;
      cause?: unknown;
      accountStatus?: "untracked";
    };

export type BackgroundAutomationIdentityResult =
  | { ok: true; identity: AutomationExecutionIdentity }
  | {
      ok: false;
      reason: string;
      code?: AutomationIdentityFailureCode;
      cause?: unknown;
    };

function identityLookupFailure(
  reason: string,
  cause: unknown,
): Extract<AutomationIdentityValidation, { ok: false }> {
  return {
    ok: false,
    reason,
    code: isTransientDatabaseError(cause, { source: "database" })
      ? "owner_unverifiable"
      : CONFIG_INVALID_ERROR_CODE,
    cause,
  };
}

export async function validateAutomationRunIdentity(
  ownerEmail: string,
  orgId?: string,
): Promise<AutomationIdentityValidation> {
  if (
    ownerEmail === "__shared__" ||
    organizationIdFromResourceOwner(ownerEmail)
  ) {
    return { ok: true };
  }

  let accountUntracked = false;
  try {
    const account = await lookupOwnerAccount(ownerEmail);
    if (account === "missing") {
      return {
        ok: false,
        reason: `user "${ownerEmail}" no longer exists`,
        code: OWNER_MISSING_ERROR_CODE,
      };
    }
    accountUntracked = account === "untracked";
  } catch (error) {
    const message =
      error instanceof Error ? error.message.toLowerCase() : String(error);
    const authTablesAreUnconfigured =
      !orgId &&
      (message.includes("does not exist") ||
        message.includes("undefined table"));
    if (authTablesAreUnconfigured) return { ok: true };
    return identityLookupFailure(
      `could not verify user "${ownerEmail}" for this run`,
      error,
    );
  }

  if (!orgId) return { ok: true };

  try {
    const memberRows = await queryOrgMembers({
      sql: `SELECT 1 FROM org_members
            WHERE org_id = ? AND LOWER(email) = LOWER(?)
              AND federation_removal_pending_at IS NULL
            LIMIT 1`,
      args: [orgId, ownerEmail],
    });
    if (accountUntracked) {
      return {
        ok: false,
        reason: `could not verify user "${ownerEmail}": this deployment keeps no built-in user accounts`,
        code: "owner_unverifiable",
        accountStatus: "untracked",
      };
    }
    if (memberRows.length === 0) {
      return {
        ok: false,
        reason: `user "${ownerEmail}" is no longer a member of org "${orgId}"`,
        code: OWNER_MISSING_ERROR_CODE,
      };
    }
    return { ok: true };
  } catch (cause) {
    return identityLookupFailure(
      `could not verify membership in org "${orgId}"`,
      cause,
    );
  }
}

export async function resolveBackgroundAutomationIdentity(
  automation: BackgroundAutomationContext,
): Promise<BackgroundAutomationIdentityResult> {
  const resolveExecutionIdentity = async (): Promise<
    Awaited<ReturnType<typeof resolveAutomationExecutionIdentity>>
  > => {
    try {
      return await resolveAutomationExecutionIdentity(
        automation.resource.owner,
        automation.meta,
      );
    } catch (cause) {
      return identityLookupFailure(
        "Could not verify the automation execution identity.",
        cause,
      );
    }
  };
  if (automation.meta.triggerType) {
    const resolved = await resolveExecutionIdentity();
    if (!resolved.ok) return resolved;
    // The service verifies an organization creator exists; a personal
    // automation's owner was never looked up, so a deleted user kept running.
    if (!organizationIdFromResourceOwner(automation.resource.owner)) {
      const exists = await validateAutomationRunIdentity(
        resolved.identity.userEmail,
      );
      if (!exists.ok) return exists;
    }
    return resolved;
  }

  const owner = automation.resource.owner;
  const ownerOrgId = organizationIdFromResourceOwner(owner);
  const declaredOrgId = automation.meta.orgId?.trim() || undefined;
  const createdBy = automation.meta.createdBy?.trim() || undefined;
  if (!ownerOrgId && owner !== SHARED_OWNER) {
    if (createdBy && createdBy.toLowerCase() !== owner.trim().toLowerCase()) {
      return {
        ok: false,
        reason: "Personal automation creator does not match its owner.",
        code: "config_invalid",
      };
    }
    if (!declaredOrgId) {
      const resolved = await resolveExecutionIdentity();
      if (!resolved.ok) return resolved;
      const validity = await validateAutomationRunIdentity(
        resolved.identity.userEmail,
      );
      if (!validity.ok) return validity;
      return resolved;
    }
  } else if (declaredOrgId && declaredOrgId !== (ownerOrgId ?? undefined)) {
    return {
      ok: false,
      reason: "Automation metadata does not match its owner.",
      code: "config_invalid",
    };
  }

  const effectiveRunAs = automation.meta.runAs ?? "creator";
  const userEmail =
    effectiveRunAs === "creator" && (ownerOrgId || owner === SHARED_OWNER)
      ? createdBy || owner
      : owner;
  const orgId =
    recoveredFactoryOwnerOrgId(
      automation.meta,
      automation.resource.path,
      owner,
    ) ??
    ownerOrgId ??
    declaredOrgId;
  const validity = await validateAutomationRunIdentity(userEmail, orgId);
  return validity.ok
    ? {
        ok: true,
        identity: {
          userEmail,
          orgId,
          ...(!orgId && automation.resource.owner === SHARED_OWNER
            ? { defaultAgentEngineScope: "deployment" as const }
            : {}),
          eventOwner: userEmail.toLowerCase(),
        },
      }
    : validity;
}

export function isBackgroundAutomationRunActive(
  meta: Pick<JobFrontmatter, "lastRun" | "lastStatus" | "lastHistoryId">,
  now = new Date(),
): boolean {
  if (meta.lastStatus !== "running") return false;
  // Exact firing markers remain owned until the scheduler reconciles history.
  if (meta.lastHistoryId) return true;
  if (!meta.lastRun) return false;
  const startedAt = new Date(meta.lastRun).getTime();
  return (
    Number.isFinite(startedAt) &&
    now.getTime() - startedAt < resolveBackgroundRunHardTimeoutMs()
  );
}

export function backgroundRunCutOffReason(run: {
  events?: readonly { event: { type: string; reason?: string } }[];
}): string | null {
  const events = run.events ?? [];
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i].event;
    if (event.type === "auto_continue") {
      return event.reason === "run_timeout" || event.reason === "no_progress"
        ? event.reason
        : null;
    }
    if (event.type === "done" || event.type === "error") return null;
  }
  return null;
}

function uniqueToolNames(names: readonly string[]): string[] {
  return [...new Set(names)];
}

function assertHardDeadline(deadlineAt?: number): void {
  if (deadlineAt !== undefined && Date.now() >= deadlineAt) {
    throw new BackgroundAutomationRunError(
      "Background automation time budget expired during setup.",
      "background_automation_hard_timeout",
    );
  }
}

function assertRequestedMcpToolsAvailable(
  automation: BackgroundAutomationContext,
  actions: Record<string, ActionEntry>,
): void {
  const requested = automation.meta.mcpTools ?? [];
  const missing = requested.filter((toolName) => !actions[toolName]);
  if (missing.length > 0) {
    throw new BackgroundAutomationRunError(
      `Configured MCP tools are unavailable in this run: ${missing.join(", ")}. Reconnect the MCP server or update the automation's capability list.`,
      MISSING_TOOLS_ERROR_CODE,
    );
  }
}

function missingCredentialsMessage(ownerEmail: string, orgId?: string): string {
  const kind = automationOwnerKind(ownerEmail);
  if (kind === "user") return LLM_MISSING_CREDENTIALS_MESSAGE;
  // A shared or organization automation never borrows its creator's personal
  // connection, so only someone who administers that scope can fix this.
  const scope =
    kind === "organization"
      ? `organization "${orgId ?? organizationIdFromResourceOwner(ownerEmail)}"`
      : "the shared workspace";
  return `${LLM_MISSING_CREDENTIALS_MESSAGE} This automation runs as ${scope}, so an admin of ${kind === "organization" ? "that organization" : "the workspace"} must connect the provider; the creator's personal connection is not used.`;
}

async function assertLlmCredentialsUsable(input: {
  engine: AgentEngine;
  ownerKey: ResolvedOwnerApiKey;
  ownerEmail: string;
  orgId?: string;
}): Promise<void> {
  let usable: boolean;
  try {
    usable = await isResolvedEngineUsableForRequest(input.engine, {
      apiKey: input.ownerKey.apiKey,
      apiKeyEnvVar: input.ownerKey.apiKeyEnvVar,
      apiKeyEngineBinding: input.ownerKey.apiKeyEngineBinding,
      apiKeyProvenance: input.ownerKey.credentialProvenance,
      credentialIdentity: { userEmail: input.ownerEmail, orgId: input.orgId },
    });
  } catch (error) {
    if (
      error instanceof CredentialStoreUnavailableError ||
      error instanceof BuilderCredentialLookupError
    ) {
      // An unreadable credential store is not an absent credential: this is
      // retried, never recorded as missing_credentials.
      throw new BackgroundAutomationRunError(
        "The credential store could not be read, so the LLM credential could not be checked.",
        CREDENTIAL_STORE_UNAVAILABLE_ERROR_CODE,
      );
    }
    throw error;
  }
  if (!usable) {
    throw new BackgroundAutomationRunError(
      missingCredentialsMessage(input.ownerEmail, input.orgId),
      LLM_MISSING_CREDENTIALS_ERROR_CODE,
    );
  }
}

/**
 * The cause a failed run recorded for itself. Without this, a run that ended
 * on `missing_credentials` surfaced as the generic "ended with status:
 * errored" and the owner never learned why.
 *
 * A run that yielded to a connection request is a failed run even though it
 * ended on a clean `done`: nobody is there to answer the request.
 */
export function backgroundRunTerminalError(run: {
  events?: readonly {
    event: AutomationTerminalEvent;
  }[];
}): { message: string; errorCode?: string } | null {
  return automationRunTerminalError(
    (run.events ?? []).map(({ event }) => event),
  );
}

/**
 * Organization and shared jobs run as a scope, which has no inbox. Their
 * creator is told only while still a member of that scope (the alert carries
 * the automation's real error text); otherwise an org owner or admin is.
 */
async function notificationEmailFor(
  automationName: string,
  ownerEmail: string,
  createdBy: string | undefined,
  orgId: string | undefined,
): Promise<string | undefined> {
  const owner = ownerEmail.trim();
  if (owner.includes("@") && automationOwnerKind(owner) === "user") {
    return owner;
  }
  const creator = createdBy?.trim();
  if (creator?.includes("@") && automationOwnerKind(creator) === "user") {
    const validity = await validateAutomationRunIdentity(creator, orgId);
    if (validity.ok) return creator;
    if (
      validity.code !== OWNER_MISSING_ERROR_CODE &&
      validity.accountStatus !== "untracked"
    ) {
      throw new BackgroundAutomationRunError(
        validity.reason,
        validity.code,
        undefined,
        { cause: validity.cause },
      );
    }
  }
  const admin = orgId ? await orgAdminEmail(orgId) : undefined;
  if (!admin) {
    console.error(
      `[automations] automation_alert_no_recipient: "${automationName}" runs as ${owner} and has no member to alert (creator "${creator ?? "none"}" is not a current member${orgId ? `, org "${orgId}" has no owner or admin` : ""}).`,
    );
  }
  return admin;
}

async function orgAdminEmail(orgId: string): Promise<string | undefined> {
  const rows = await queryOrgMembers({
    sql: `SELECT email FROM org_members
          WHERE org_id = ? AND role IN ('owner', 'admin')
            AND federation_removal_pending_at IS NULL
          ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END, email
          LIMIT 1`,
    args: [orgId],
  });
  const email = rows[0]?.email;
  return typeof email === "string" && email ? email : undefined;
}

function createRunId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9._-]/g, "-");
  return `${safePrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function startBackgroundAutomationHistory(
  automation: BackgroundAutomationContext,
  ownerEmail: string,
  orgId?: string,
  appId?: string,
  options?: StartAutomationRunOptions,
): Promise<string> {
  let notificationEmail: string | undefined;
  let lookupFailure: BackgroundAutomationRunError | undefined;
  try {
    notificationEmail = await notificationEmailFor(
      automation.name,
      ownerEmail,
      automation.meta.createdBy,
      orgId,
    );
  } catch (cause) {
    const lookupCause =
      cause instanceof BackgroundAutomationRunError ? cause.cause : cause;
    const message =
      cause instanceof BackgroundAutomationRunError
        ? cause.message
        : `Could not resolve the alert recipient for automation "${automation.name}"${orgId ? ` in org "${orgId}"` : ""}`;
    lookupFailure = isTransientDatabaseError(lookupCause, {
      source: "database",
    })
      ? new BackgroundAutomationRunError(
          message,
          "automation_recipient_lookup_unavailable",
          undefined,
          { cause: lookupCause },
        )
      : cause instanceof BackgroundAutomationRunError
        ? cause
        : new BackgroundAutomationRunError(
            message,
            "automation_notification_recipient_unavailable",
            undefined,
            { cause },
          );
  }
  let historyId: string;
  try {
    historyId = await startAutomationRun(
      {
        ...automationRunOwnership(automation.resource.owner, ownerEmail, orgId),
        automation: automation.name,
        path: automation.resource.path,
        ...(appId !== undefined ? { appId } : {}),
        ...(notificationEmail !== undefined ? { notificationEmail } : {}),
      },
      options,
    );
    if (lookupFailure) {
      await finishAutomationRun(
        historyId,
        "error",
        lookupFailure.message,
        lookupFailure.errorCode,
        { notify: false, requirePersisted: true, expectedRunId: null },
      );
    }
  } catch (historyFailure) {
    if (!lookupFailure) throw historyFailure;
    throw new BackgroundAutomationRunError(
      lookupFailure.message,
      lookupFailure.errorCode,
      undefined,
      {
        cause: new AggregateError(
          [lookupFailure, historyFailure],
          "Recipient lookup and failure history persistence failed",
        ),
      },
    );
  }
  if (lookupFailure) {
    console.error(
      `[automations] Could not verify the alert recipient for "${automation.name}" (history "${historyId}", org "${orgId ?? "none"}"):`,
      lookupFailure,
    );
    throw lookupFailure;
  }
  return historyId;
}

export async function runBackgroundAutomation(
  options: BackgroundAutomationRunOptions,
  deps: BackgroundAutomationDeps,
): Promise<BackgroundAutomationRunResult> {
  const { automation } = options;
  let historyId: string | null = null;
  if (options.historyId) {
    historyId = options.historyId;
  } else {
    try {
      historyId = await startBackgroundAutomationHistory(
        automation,
        options.ownerEmail,
        options.orgId,
        deps.appId,
      );
    } catch (err) {
      if (err instanceof BackgroundAutomationRunError) throw err;
      console.error(
        `[automations] Could not open a history record for "${automation.name}"; running anyway:`,
        err,
      );
    }
  }

  let result: BackgroundAutomationRunResult;
  const runIdRef: AutomationRunRef = {
    current: options.resume?.previousRunId ?? null,
    threadId: options.resume?.threadId,
  };
  try {
    result = await executeBackgroundAutomation(
      options,
      deps,
      historyId,
      runIdRef,
    );
  } catch (err) {
    if (
      err instanceof StaleExecutionFenceError ||
      err instanceof AutomationSchedulerLeaseLostError ||
      err instanceof AutomationRecoveryProjectionDeferredError ||
      err instanceof AutomationRecoveryStorageError ||
      (err instanceof BackgroundAutomationRunError &&
        (err.errorCode === "background_automation_claim_lost" ||
          err.errorCode === "background_automation_history_write_failed"))
    )
      throw err;
    const { failure, transition } = await automationFailureDetails(
      automation,
      options,
      runIdRef,
      err,
    );
    captureError(err, {
      tags: {
        area: "background-automation",
        automation: automation.name,
        scope: options.orgId ? "organization" : "personal",
        errorCode: failure.code,
        failureKind: failure.precondition ? "precondition" : "runtime",
        ownerKind: automationOwnerKind(options.ownerEmail),
      },
      extra: {
        automationPath: automation.resource.path,
        automationName: automation.name,
        appId: deps.appId,
        historyId,
        errorCode: failure.code,
        consecutiveFailures: transition.consecutiveFailures,
        paused: transition.pause,
      },
      ...(runIdRef.current ? { aiTraceId: runIdRef.current } : {}),
      failure: {
        automationName: automation.name,
        // Outside any request, so the boundary cannot read the scope itself.
        userScope: options.orgId ? "org" : "personal",
        ...(runIdRef.threadId ? { threadId: runIdRef.threadId } : {}),
      },
    });
    if (!runIdRef.completionCallbackStarted) {
      await recordAutomationFailureOutcome(
        historyId,
        automation,
        options,
        runIdRef,
        err,
        { details: { failure, transition } },
      );
    }
    throw new BackgroundAutomationRunError(
      failure.message,
      failure.code,
      failure.deliveryNote,
    );
  }
  return result;
}

async function automationFailureDetails(
  automation: BackgroundAutomationContext,
  options: BackgroundAutomationRunOptions,
  runIdRef: AutomationRunRef,
  error: unknown,
): Promise<{
  failure: AutomationFailure;
  transition: ReturnType<typeof applyAutomationFailure>;
}> {
  const failure = classifyAutomationFailure(error);
  if (runIdRef.current) {
    failure.deliveryNote = await readAutomationRunDeliveryNote(
      runIdRef.current,
    );
  }
  const transition = applyAutomationFailure(
    automation.meta,
    failure,
    new Date(),
    { countTowardPause: !options.manual, eventId: options.eventId },
  );
  return { failure, transition };
}

async function recordAutomationFailureOutcome(
  historyId: string | null,
  automation: BackgroundAutomationContext,
  options: BackgroundAutomationRunOptions,
  runIdRef: AutomationRunRef,
  error: unknown,
  input?: {
    details?: Awaited<ReturnType<typeof automationFailureDetails>>;
  },
): Promise<void> {
  const { failure, transition } =
    input?.details ??
    (await automationFailureDetails(automation, options, runIdRef, error));
  await recordRunOutcome(
    historyId,
    runIdRef.current,
    "error",
    transition.pause
      ? pausedMessage(
          failure.code,
          transition.consecutiveFailures,
          failure.message,
          failure.deliveryNote,
        )
      : withDeliveryNote(failure.message, failure.deliveryNote),
    failure.code,
    // A precondition failure repeats identically until fixed, so only the
    // run that pauses the automation emails its owner.
    !(failure.precondition && !transition.pause),
    Boolean(options.historyId),
  );
}

interface JobRunnerRunOptions {
  runnerId: string;
  automation: BackgroundAutomationContext;
  ownerEmail: string;
  orgId?: string;
  historyId?: string;
  requestContext?: Omit<RequestContext, "userEmail" | "orgId">;
  assertCanStart?: () => Promise<void>;
  resume?: AutomationResume;
  manual?: boolean;
}

/**
 * Runs a job's registered runner in place of the agent loop and settles its
 * history row exactly once, with the same failure alert and pause message an
 * agent run gets.
 */
export async function runJobRunner(
  options: JobRunnerRunOptions,
): Promise<BackgroundAutomationRunResult> {
  const { automation, historyId, runnerId } = options;
  if (!historyId)
    throw new BackgroundAutomationRunError(
      `Job runner "${runnerId}" has no run history row.`,
      "background_automation_history_write_failed",
    );
  // A runner's row never gets a run id; a resumed row is the one case that has one.
  const expectedRunId = options.resume?.previousRunId ?? null;
  const startedAt = Date.now();
  const hardMs = resolveBackgroundRunHardTimeoutMs();
  // The resolver is 0 outside a hosted function, which would leave no soft budget.
  const softMs =
    resolveBackgroundAutomationSoftTimeoutMs() ||
    Math.max(1_000, hardMs - BACKGROUND_AUTOMATION_SOFT_TIMEOUT_HEADROOM_MS);
  const controller = new AbortController();
  let hardTimer: ReturnType<typeof setTimeout> | undefined;
  let result: JobRunnerResult;
  try {
    if (automation.meta.mcpManaged) {
      const messages = await automationOutcomeMessagesForUser(
        options.ownerEmail,
      );
      throw new BackgroundAutomationRunError(
        messages.mcpApprovalUnavailable,
        CONFIG_INVALID_ERROR_CODE,
      );
    }
    const runner = getJobRunner(runnerId);
    if (!runner)
      throw new BackgroundAutomationRunError(
        `No job runner named "${runnerId}" is registered in this app.`,
        "job_runner_unavailable",
      );
    if (automation.meta.executionHostId)
      throw new BackgroundAutomationRunError(
        `Job runner "${runnerId}" cannot run on an execution host.`,
        CONFIG_INVALID_ERROR_CODE,
      );
    if (options.resume)
      throw new BackgroundAutomationRunError(
        `Job runner "${runnerId}" cannot resume an agent run.`,
        CONFIG_INVALID_ERROR_CODE,
      );
    const hardTimeout = new Promise<never>((_, reject) => {
      hardTimer = setTimeout(() => {
        controller.abort();
        reject(
          new BackgroundAutomationRunError(
            `Background automation timed out after ${Math.round(hardMs / 60_000)} minutes`,
            "background_automation_hard_timeout",
          ),
        );
      }, hardMs);
    });
    const context: JobRunnerContext = {
      name: automation.name,
      path: automation.resource.path,
      meta: automation.meta,
      ownerEmail: options.ownerEmail,
      ...(options.orgId ? { orgId: options.orgId } : {}),
      historyId,
      manual: options.manual === true,
      scheduledFor: options.manual ? null : (automation.meta.nextRun ?? null),
      deadlineAt: startedAt + softMs,
      hardDeadlineAt: startedAt + hardMs,
      signal: controller.signal,
      assertCanContinue: options.assertCanStart ?? (async () => {}),
      actionAutomation: {
        triggerId: automation.resource.id,
        triggerName: automation.name,
        ...(automation.meta.delegatedPolicyId
          ? { policyId: automation.meta.delegatedPolicyId }
          : {}),
      },
    };
    result = await Promise.race([
      runWithRequestContext(
        {
          ...options.requestContext,
          userEmail: options.ownerEmail,
          orgId: options.orgId,
        },
        () => runner(context),
      ),
      hardTimeout,
    ]);
  } catch (err) {
    if (
      err instanceof AutomationSchedulerLeaseLostError ||
      err instanceof AutomationRecoveryProjectionDeferredError ||
      err instanceof AutomationRecoveryStorageError ||
      (err instanceof BackgroundAutomationRunError &&
        err.errorCode === "background_automation_history_write_failed")
    )
      throw err;
    const failure = classifyAutomationFailure(err);
    const transition = applyAutomationFailure(
      automation.meta,
      failure,
      new Date(),
      { countTowardPause: !options.manual },
    );
    captureError(err, {
      tags: {
        area: "job-runner",
        automation: automation.name,
        runner: runnerId,
        scope: options.orgId ? "organization" : "personal",
        errorCode: failure.code,
        failureKind: failure.precondition ? "precondition" : "runtime",
        ownerKind: automationOwnerKind(options.ownerEmail),
      },
      extra: {
        automationPath: automation.resource.path,
        historyId,
        errorCode: failure.code,
        consecutiveFailures: transition.consecutiveFailures,
        paused: transition.pause,
      },
    });
    await recordRunOutcome(
      historyId,
      expectedRunId,
      "error",
      transition.pause
        ? pausedMessage(
            failure.code,
            transition.consecutiveFailures,
            failure.message,
            failure.deliveryNote,
          )
        : withDeliveryNote(failure.message, failure.deliveryNote),
      failure.code,
      !(failure.precondition && !transition.pause),
      true,
    );
    throw new BackgroundAutomationRunError(
      failure.message,
      failure.code,
      failure.deliveryNote,
    );
  } finally {
    if (hardTimer) clearTimeout(hardTimer);
  }
  await recordRunOutcome(
    historyId,
    expectedRunId,
    result.status,
    result.status === "skipped" ? result.reason : undefined,
    undefined,
    true,
    true,
  );
  const runId = result.runId ?? historyId;
  return result.status === "skipped"
    ? { status: "skipped", reason: result.reason, responseText: "", runId }
    : { status: "success", responseText: "", runId };
}

async function recordRunThread(
  historyId: string | null,
  threadId: string,
  runId: string,
  strict: boolean,
  expectedRunId?: string,
): Promise<void> {
  if (!historyId) return;
  try {
    await attachAutomationRunThread(historyId, threadId, runId, {
      requirePersisted: strict,
      ...(expectedRunId !== undefined ? { expectedRunId } : {}),
    });
  } catch (err) {
    if (err instanceof AutomationRunHistoryClaimLostError)
      throw new BackgroundAutomationRunError(
        deliveryNoteForEvents(null),
        err.errorCode,
      );
    if (strict)
      throw new BackgroundAutomationRunError(
        deliveryNoteForEvents(null),
        "background_automation_history_write_failed",
      );
    console.error(
      `[automations] Could not attach thread ${threadId} to run ${historyId}:`,
      err,
    );
  }
}

function backgroundAutomationPersistFailure(input: {
  run: ActiveRun;
  hardTimedOut: boolean;
  hardTimeoutMs?: number;
}): { message: string; errorCode: string } | undefined {
  if (input.hardTimedOut) {
    const minutes = Math.round(
      (input.hardTimeoutMs ?? BACKGROUND_RUN_HARD_TIMEOUT_MS) / 60_000,
    );
    return {
      message: `Background automation timed out after ${minutes} minutes`,
      errorCode: "background_automation_hard_timeout",
    };
  }
  const cutOffReason = backgroundRunCutOffReason(input.run);
  if (cutOffReason) {
    return {
      message: `Background automation was cut off before finishing (${cutOffReason})`,
      errorCode: "background_automation_cut_off",
    };
  }
  // Decided here, ahead of work confirmation: the failed tool that preceded the
  // request would otherwise type the run `automation_no_confirmed_work`.
  const cause = backgroundRunTerminalError(input.run);
  if (cause?.errorCode === CONNECTION_REQUIRED_ERROR_CODE) {
    return { message: cause.message, errorCode: cause.errorCode };
  }
  return undefined;
}

async function persistBackgroundAutomationTurn(input: {
  threadId: string;
  threadTitle: string;
  prompt: string;
  run: Pick<ActiveRun, "runId" | "turnId" | "startedAt" | "events">;
  persistAssistant?: boolean;
  persistFailure?: { message: string; errorCode: string };
}): Promise<void> {
  const fence = currentExecutionFence();
  if (
    fence &&
    (fence.threadId !== input.threadId ||
      fence.runId !== input.run.runId ||
      fence.turnId !== input.run.turnId)
  ) {
    throw new StaleExecutionFenceError(fence);
  }
  await withThreadDataLock(input.threadId, async () => {
    const row = await getThread(input.threadId);
    if (!row) {
      throw new Error(
        `Background automation thread ${input.threadId} was not found while saving run ${input.run.runId}.`,
      );
    }

    let repo: unknown;
    try {
      repo = JSON.parse(row.threadData || "{}");
    } catch {
      throw new Error(
        `Background automation thread ${input.threadId} has unreadable thread data.`,
      );
    }
    if (!repo || typeof repo !== "object" || Array.isArray(repo)) {
      throw new Error(
        `Background automation thread ${input.threadId} has unreadable thread data.`,
      );
    }

    repo = upsertUserMessage(
      repo,
      buildUserMessage({
        text: input.prompt,
        runId: input.run.turnId,
        turnId: input.run.turnId,
      }),
    );
    const events = [...(input.run.events ?? [])];
    if (input.persistFailure) {
      events.push({
        seq: events.length,
        event: {
          type: "error",
          error: input.persistFailure.message,
          errorCode: input.persistFailure.errorCode,
          recoverable: false,
        },
      });
    }
    const assistantMsg =
      input.persistAssistant === false
        ? null
        : await buildAssistantMessageFromRunJournal({
            threadId: input.threadId,
            turnId: input.run.turnId,
            runId: input.run.runId,
            runEvents: events,
            options: {
              suppressInternalContinuation: !input.persistFailure,
              runDurationMs: Number.isFinite(input.run.startedAt)
                ? Math.max(0, Date.now() - input.run.startedAt)
                : undefined,
            },
          });
    if (assistantMsg) {
      repo = foldAssistantTurn(repo, assistantMsg, {
        runId: input.run.runId,
        turnId: input.run.turnId,
      });
    }

    const meta = extractThreadMeta(repo);
    const messages = (repo as { messages?: unknown[] }).messages;
    const updated = await updateThreadData(
      input.threadId,
      JSON.stringify(repo),
      input.threadTitle || row.title,
      meta.preview || row.preview,
      Array.isArray(messages) ? messages.length : 0,
    );
    if (!updated) {
      throw new Error(
        `Background automation thread ${input.threadId} was not updated while saving run ${input.run.runId}.`,
      );
    }
  });
}

async function recordRunOutcome(
  historyId: string | null,
  expectedRunId: string | null,
  status: "success" | "error" | "skipped",
  error?: string,
  errorCode?: string,
  notify = true,
  strict = false,
): Promise<void> {
  if (!historyId) return;
  try {
    const writeOptions =
      notify && !strict
        ? undefined
        : {
            notify,
            ...(strict ? { requirePersisted: true, expectedRunId } : {}),
          };
    await finishAutomationRun(
      historyId,
      status,
      error,
      errorCode,
      writeOptions,
    );
  } catch (err) {
    if (err instanceof StaleExecutionFenceError) throw err;
    console.error(
      `[automations] Could not record run ${historyId} as ${status}:`,
      err,
    );
    if (strict)
      throw new BackgroundAutomationRunError(
        deliveryNoteForEvents(null),
        "background_automation_history_write_failed",
      );
  }
}

async function confirmAutomationWork(
  automation: BackgroundAutomationContext,
  ownerEmail: string,
  run: ActiveRun,
  responseText: string,
  actions: Record<string, ActionEntry>,
  noOpReason: string | undefined,
  priorEvents: readonly AgentChatEvent[],
): Promise<{ status: "success" } | { status: "skipped"; reason: string }> {
  const evidence = inspectAutomationWork(
    [...priorEvents, ...(run.events ?? []).map(({ event }) => event)],
    {
      noOpReason,
      confirmsWork: (tool) => actions[tool]?.confirmsAutomationWork !== false,
    },
  );
  if (evidence.status === "skipped") return evidence;
  const { deliveryPlatform, deliveryDestination } = automation.meta;
  const deliveryResponseText =
    responseText.trim() ||
    collectFinalResponseTextFromAgentEvents(priorEvents, {
      fallbackToPreToolText: false,
    });
  if (
    (evidence.status === "success" ||
      (!evidence.noOpDeclared && !evidence.failedTool?.outcomeUnknown)) &&
    deliveryPlatform &&
    deliveryDestination &&
    deliveryResponseText.trim()
  ) {
    const { getDefaultAdapter } =
      await import("../integrations/adapters/index.js");
    const adapter = getDefaultAdapter(deliveryPlatform);
    if (!adapter?.sendMessageToTarget) {
      throw new BackgroundAutomationRunError(
        `Automation delivery is not supported for ${deliveryPlatform}`,
        CONFIG_INVALID_ERROR_CODE,
      );
    }
    const outgoing = adapter.formatAgentResponse(deliveryResponseText);
    const target = {
      destination: deliveryDestination,
      threadRef: automation.meta.deliveryThreadRef ?? null,
      tenantId: automation.meta.deliveryTenantId,
    };
    const fence = currentExecutionFence();
    if (
      !fence ||
      fence.threadId !== run.threadId ||
      fence.turnId !== run.turnId ||
      fence.runId !== run.runId
    ) {
      throw new BackgroundAutomationRunError(
        automationRecoveryMessagesForLocale().unreadable,
        "background_automation_delivery_journal_unavailable",
      );
    }
    const deliveryIntent: AgentExecutionStepIntent = {
      ...fence,
      stepId: "background-automation-delivery",
      operationId: "background-automation-delivery",
      toolName: "background-automation-delivery",
      inputJson: JSON.stringify({
        platform: deliveryPlatform,
        target,
        outgoingFingerprint: toolCallInputFingerprint(outgoing),
      }),
      replayPolicy: "never",
    };
    const admission = await beginAgentExecutionStep(deliveryIntent);
    if (admission.status === "completed") {
      let receipt: unknown;
      try {
        receipt = admission.resultJson
          ? JSON.parse(admission.resultJson)
          : undefined;
      } catch {
        receipt = undefined;
      }
      if (
        !receipt ||
        typeof receipt !== "object" ||
        (receipt as { receipt?: { accepted?: unknown } }).receipt?.accepted !==
          true
      ) {
        throw new BackgroundAutomationRunError(
          automationRecoveryMessagesForLocale().unreadable,
          "background_automation_delivery_journal_unreadable",
        );
      }
      return { status: "success" };
    }
    if (admission.status === "unknown") {
      throw new BackgroundAutomationRunError(
        automationRecoveryMessagesForLocale().deliveryUnknown,
        "background_automation_delivery_unknown",
      );
    }

    await assertConfiguredDeliveryAllowed(automation, ownerEmail);
    await markAgentExecutionStepDispatched(deliveryIntent);
    await adapter.sendMessageToTarget(outgoing, target);
    await completeAgentExecutionStep(
      deliveryIntent,
      JSON.stringify({
        result: "Automation response delivered.",
        isError: false,
        completedSideEffect: true,
        receipt: { accepted: true },
      }),
    );
    return { status: "success" };
  }
  if (evidence.status === "success") return evidence;

  const messages = await automationOutcomeMessagesForUser(ownerEmail);
  const unknown = evidence.failedTool?.outcomeUnknown;
  const detail = unknown ? undefined : evidence.failedTool?.result;
  throw new BackgroundAutomationRunError(
    `${unknown ? `${messages.outcomeUnknown} ` : ""}${deliveryPlatform && deliveryDestination ? messages.emptyDelivery : messages.noWork}${detail ? ` ${detail}` : ""}`,
    automationWorkFailureCode(evidence.failedTool),
  );
}

/**
 * Everything below runs before any thread or `agent_runs` row exists, so an
 * automation that cannot run fails here, once, instead of leaving a "Job:"
 * chat thread per scheduler tick.
 */
async function assertDeliveryTargetSupported(
  automation: BackgroundAutomationContext,
  ownerEmail: string,
): Promise<void> {
  const { deliveryPlatform, deliveryDestination } = automation.meta;
  if (!deliveryPlatform || !deliveryDestination) return;
  await assertConfiguredDeliveryAllowed(automation, ownerEmail);
  const { getDefaultAdapter } =
    await import("../integrations/adapters/index.js");
  if (!getDefaultAdapter(deliveryPlatform)?.sendMessageToTarget) {
    throw new BackgroundAutomationRunError(
      `Automation delivery is not supported for ${deliveryPlatform}`,
      CONFIG_INVALID_ERROR_CODE,
    );
  }
}

async function assertConfiguredDeliveryAllowed(
  automation: BackgroundAutomationContext,
  ownerEmail: string,
): Promise<void> {
  if (!automation.meta.mcpManaged) return;
  const messages = await automationOutcomeMessagesForUser(ownerEmail);
  throw new BackgroundAutomationRunError(
    messages.mcpApprovalUnavailable,
    CONFIG_INVALID_ERROR_CODE,
  );
}

async function resolveUsableBackgroundEngine(
  identity: { ownerEmail: string; orgId?: string },
  deps: BackgroundAutomationDeps,
  assertDeadline: () => void,
): Promise<AgentEngine> {
  const { ownerEmail, orgId } = identity;
  assertDeadline();
  const ownerApiKey = await resolveOwnerEngineApiKey({
    ownerEmail,
    ...(deps.apiKey ? { anthropicFallback: deps.apiKey } : {}),
  });
  assertDeadline();
  const engine =
    deps.engine ??
    (await resolveEngine({
      apiKey: ownerApiKey.apiKey,
      apiKeyEnvVar: ownerApiKey.apiKeyEnvVar,
      apiKeyEngineBinding: ownerApiKey.apiKeyEngineBinding,
      apiKeyProvenance: ownerApiKey.credentialProvenance,
      appId: deps.appId,
      credentialIdentity: { userEmail: ownerEmail, orgId },
    }));
  await assertLlmCredentialsUsable({
    engine,
    ownerKey: ownerApiKey,
    ownerEmail,
    ...(orgId ? { orgId } : {}),
  });
  return engine;
}

async function resolveBackgroundAutomationModel(
  engine: AgentEngine,
  automationModel: string | undefined,
  deps: BackgroundAutomationDeps,
): Promise<string> {
  const modelCandidate =
    automationModel ??
    deps.model ??
    (await getStoredModelForEngine(engine, { appId: deps.appId })) ??
    engine.defaultModel;
  return normalizeModelForEngine(engine, modelCandidate);
}

/**
 * Whether the automation's run identity has a usable LLM credential right now,
 * without starting a run. The scheduler asks this to resume an automation it
 * paused for `missing_credentials` as soon as the credential exists.
 */
export async function checkBackgroundAutomationCredentials(
  identity: AutomationExecutionIdentity,
  deps: BackgroundAutomationDeps,
  automationModel?: string,
): Promise<
  | { ok: true; engine: AgentEngine; model: string }
  | { ok: false; failure: AutomationFailure }
> {
  try {
    const { engine, model } = await runWithRequestContext(
      {
        userEmail: identity.userEmail,
        orgId: identity.orgId,
        ...automationRunScopeContext(identity),
      },
      async () => {
        const engine = await resolveUsableBackgroundEngine(
          identity.orgId === undefined
            ? { ownerEmail: identity.userEmail }
            : { ownerEmail: identity.userEmail, orgId: identity.orgId },
          deps,
          () => undefined,
        );
        const model = await resolveBackgroundAutomationModel(
          engine,
          automationModel,
          deps,
        );
        return { engine, model };
      },
    );
    return { ok: true, engine, model };
  } catch (error) {
    return { ok: false, failure: classifyAutomationFailure(error) };
  }
}

async function surfaceAutomationActions(
  actions: Record<string, ActionEntry>,
  deps: BackgroundAutomationDeps,
  run: {
    automation: BackgroundAutomationContext;
    ownerEmail: string;
    orgId?: string | undefined;
  },
): Promise<Record<string, ActionEntry>> {
  if (!deps.resolveActionSurface) return actions;
  const surface = normalizeAgentActionSurfaceResolution(
    await deps.resolveActionSurface({
      event: undefined,
      ownerEmail: run.ownerEmail,
      orgId: run.orgId ?? null,
      mode: "act",
      internalContinuation: false,
      automation: { name: run.automation.name },
      availableActionNames: Object.keys(actions),
    }),
  );
  if (surface.mode === "default") return actions;
  return filterActionsByAllowedNames(actions, surface.allowedActionNames);
}

async function executeBackgroundAutomation(
  options: BackgroundAutomationRunOptions,
  deps: BackgroundAutomationDeps,
  historyId: string | null,
  runIdRef?: AutomationRunRef,
): Promise<BackgroundAutomationRunResult> {
  const { automation, ownerEmail, orgId, prompt, threadTitle, usageLabel } =
    options;

  return runWithRequestContext(
    {
      ...options.requestContext,
      userEmail: ownerEmail,
      orgId,
    },
    async () => {
      assertHardDeadline(options.hardDeadlineAt);
      let noOpReason: string | undefined;
      const messages = await automationOutcomeMessagesForUser(ownerEmail);
      const registeredActions = await surfaceAutomationActions(
        await deps.getActions(automation),
        deps,
        { automation, ownerEmail, orgId },
      );
      const baseActions: Record<string, ActionEntry> = {
        ...(automation.meta.mcpManaged
          ? Object.fromEntries(
              Object.entries(registeredActions)
                .filter(
                  ([name, entry]) =>
                    entry.agentTool !== false &&
                    entry.uiOnly !== true &&
                    !isFrameworkRuntimeAction(name, entry),
                )
                .map(([name, entry]) => [
                  name,
                  { ...entry, allowPersistentApproval: false },
                ]),
            )
          : registeredActions),
        [AUTOMATION_NO_OP_TOOL]: {
          ...automationNoOpAction,
          agentTool: true,
          confirmsAutomationWork: false,
          tool: {
            ...automationNoOpAction.tool,
            description: messages.noOpInstruction,
            parameters: {
              ...automationNoOpAction.tool.parameters,
              type: "object",
              properties: {
                ...automationNoOpAction.tool.parameters?.properties,
                reason: {
                  ...(automationNoOpAction.tool.parameters?.properties
                    ?.reason as Record<string, unknown>),
                  type: "string",
                  description: messages.noOpReason,
                },
              },
            },
          },
          run: async (args, ctx) => {
            const result = await automationNoOpAction.run(
              automationNoOpSchema.parse(args),
              ctx,
            );
            noOpReason = result.reason;
            return result;
          },
        },
      };
      assertHardDeadline(options.hardDeadlineAt);
      assertRequestedMcpToolsAvailable(automation, baseActions);

      const configuredInitialTools = deps.getInitialToolNames?.(automation);
      const initialToolNames = configuredInitialTools
        ? uniqueToolNames([
            ...configuredInitialTools,
            ...(automation.meta.mcpTools ?? []),
          ])
        : undefined;
      if (
        initialToolNames &&
        !initialToolNames.includes(AUTOMATION_NO_OP_TOOL)
      ) {
        initialToolNames.push(AUTOMATION_NO_OP_TOOL);
      }
      const actions =
        initialToolNames || automation.meta.mcpManaged
          ? attachToolSearch({ ...baseActions })
          : baseActions;
      const availableTools = actionsToEngineTools(actions);
      const tools = filterInitialEngineTools(availableTools, initialToolNames);

      assertHardDeadline(options.hardDeadlineAt);
      await assertDeliveryTargetSupported(automation, ownerEmail);
      const engine = await resolveUsableBackgroundEngine(
        { ownerEmail, orgId },
        deps,
        () => assertHardDeadline(options.hardDeadlineAt),
      );
      assertHardDeadline(options.hardDeadlineAt);
      const model = await resolveBackgroundAutomationModel(
        engine,
        automation.meta.model,
        deps,
      );
      assertHardDeadline(options.hardDeadlineAt);
      const [baseSystemPrompt, workspaceAppContext] = await Promise.all([
        deps.getSystemPrompt(ownerEmail),
        baseActions["call-agent"] && deps.getWorkspaceAppContext
          ? deps.getWorkspaceAppContext({
              request: prompt,
              ownerEmail,
              orgId,
              appId: deps.appId,
              workspaceAppsEnabled: true,
            })
          : Promise.resolve(""),
      ]);
      const systemPrompt = `${baseSystemPrompt}${workspaceAppContext ? `\n\n${workspaceAppContext}` : ""}\n\n${messages.noOpInstruction}`;
      assertHardDeadline(options.hardDeadlineAt);
      const resume = options.resume;
      if (resume) {
        const projection = await withAutomationRecoveryStorage(() =>
          retryRunThreadProjection(resume.previousRunId),
        );
        switch (projection.state) {
          case "deferred":
            throw new AutomationRecoveryProjectionDeferredError(
              resume.previousRunId,
            );
          case "untracked":
            // Inspection found this run before retention pruned its cleared
            // projection marker; a pending marker prevents that pruning.
            break;
          case "projected":
          case "already_projected":
            break;
        }
      }
      const thread = resume
        ? await withAutomationRecoveryStorage(() => getThread(resume.threadId))
        : await createThread(ownerEmail, {
            title: threadTitle,
            orgId: orgId ?? null,
            ...(deps.appId ? { source: { appId: deps.appId } } : {}),
          });
      if (!thread)
        throw new Error(
          `Automation recovery thread ${options.resume?.threadId} was not found`,
        );
      assertHardDeadline(options.hardDeadlineAt);
      const runId = createRunId(options.runIdPrefix);
      const turnId = options.resume?.turnId ?? runId;
      const runtimeContext = {
        now: new Date(),
        timezone: effectiveTimezone(automation.meta.timezone),
      };
      let executionPrompt =
        prompt + buildCurrentTimeUserContext(runtimeContext);
      let engineMessages: EngineMessage[] = [
        { role: "user", content: [{ type: "text", text: executionPrompt }] },
      ];
      let priorEvents: AgentChatEvent[] = [];
      if (options.resume) {
        const saved = JSON.parse(
          "threadData" in thread ? thread.threadData || "{}" : "{}",
        );
        const original = Array.isArray(saved.messages)
          ? saved.messages
              .map((entry: any) => entry.message ?? entry)
              .find(
                (message: any) =>
                  message.role === "user" &&
                  (message.metadata?.custom?.submittedTurnId === turnId ||
                    message.metadata?.custom?.submittedRunId === turnId),
              )
          : undefined;
        const originalPrompt = original
          ? threadMessageTextForEngine(original)
          : "";
        if (!originalPrompt.trim())
          throw new BackgroundAutomationRunError(
            automationRecoveryMessagesForLocale().missingPrompt,
            "background_automation_resume_context_missing",
          );
        executionPrompt = originalPrompt;
        const persistedEvents = await readAutomationRecoveryEvents(
          thread.id,
          turnId,
        );
        const events = await withAutomationRecoveryStorage(() =>
          overlayCompletedExecutionStepOutcomes(
            thread.id,
            turnId,
            persistedEvents.map(({ event }) => event),
          ),
        );
        priorEvents = events;
        const partial = buildAssistantMessage(
          events.map((event, seq) => ({ event, seq })),
          options.resume.previousRunId,
          { turnId, suppressInternalContinuation: true },
        );
        const resumed = threadDataToEngineMessages(
          {
            messages: [
              buildUserMessage({
                text: originalPrompt,
                runId: turnId,
                turnId,
              }),
              ...(partial ? [partial] : []),
            ],
          },
          { includeToolCalls: true },
        );
        const journalNote = buildResumeJournalNote(
          classifyToolCallJournal(events),
        );
        appendAgentLoopContinuation(
          resumed,
          "run_timeout",
          journalNote ? { journalNote } : {},
        );
        engineMessages = resumed;
      }
      assertHardDeadline(options.hardDeadlineAt);

      const maxHardTimeoutMs = Math.min(
        options.hardTimeoutMs ?? Number.POSITIVE_INFINITY,
        resolveBackgroundRunHardTimeoutMs(),
      );
      const softTimeoutMs = resolveBackgroundAutomationSoftTimeoutMs();

      const usageRef: {
        current: Awaited<ReturnType<typeof runAgentLoop>> | null;
      } = { current: null };
      const persistUsage = async () => {
        const usage = usageRef.current;
        if (
          !usage ||
          (usage.inputTokens <= 0 &&
            usage.outputTokens <= 0 &&
            usage.cacheReadTokens <= 0 &&
            usage.cacheWriteTokens <= 0 &&
            usage.builderCreditsUsed == null)
        ) {
          return;
        }
        const paidByOrgId = automationUsageOrgId(
          engine,
          orgId,
          options.requestContext?.providerKeyOrg?.orgId,
        );
        try {
          const { recordUsage } = await import("../usage/store.js");
          await recordUsage({
            ownerEmail,
            ...(paidByOrgId ? { orgId: paidByOrgId } : {}),
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            cacheReadTokens: usage.cacheReadTokens,
            cacheWriteTokens: usage.cacheWriteTokens,
            ...(usage.builderCreditsUsed == null
              ? {}
              : { builderCreditsUsed: usage.builderCreditsUsed }),
            engineName: usage.engineName ?? engine.name,
            model: usage.model,
            label: usageLabel,
            app: deps.appId,
            refId: options.usageRefId
              ? `${options.usageRefId}:${runId}`
              : runId,
          });
        } catch (error) {
          console.error("[automations] Failed to persist run usage:", error);
        }
      };
      let responseText = "";
      let outcome:
        | Awaited<ReturnType<typeof confirmAutomationWork>>
        | undefined;
      let hardAbortTimer: ReturnType<typeof setTimeout> | null = null;
      let hardTimedOut = false;
      let hardTimeoutProjectionRequired = false;
      let hardTimeoutThreadProjectionSaved = false;
      const completionRunRef: AutomationRunRef = runIdRef ?? {
        current: runId,
        threadId: thread.id,
      };
      completionRunRef.current = runId;
      completionRunRef.threadId = thread.id;

      assertHardDeadline(options.hardDeadlineAt);
      try {
        await persistBackgroundAutomationTurn({
          threadId: thread.id,
          threadTitle,
          prompt: executionPrompt,
          run: { runId, turnId, startedAt: Date.now(), events: [] },
          persistAssistant: false,
        });
        const afterInsert = (tx: DbExec) =>
          withDbExec(tx, async () => {
            await recordRunThread(
              historyId,
              thread.id,
              runId,
              Boolean(options.historyId),
              options.resume?.previousRunId,
            );
            if (!(await claimBackgroundRun(runId)))
              throw new Error(
                `Background automation "${automation.name}" (run "${runId}") could not claim its own freshly-inserted run row`,
              );
          });
        if (options.resume) {
          const claim = await tryClaimRunSlot(thread.id, runId, undefined, {
            turnId,
            dispatchMode: "background",
            afterInsert,
          });
          if (!claim.claimed)
            throw new BackgroundAutomationRunError(
              `Automation recovery could not claim turn ${turnId}`,
              "background_automation_claim_lost",
            );
        } else {
          await insertRun(runId, thread.id, turnId, {
            dispatchMode: "background",
            afterInsert,
          });
        }
      } catch (error) {
        if (error instanceof BackgroundAutomationRunError) throw error;
        if (options.resume) throw new AutomationRecoveryStorageError(error);
        throw error;
      }
      if (runIdRef) {
        runIdRef.current = runId;
        runIdRef.threadId = thread.id;
      }
      try {
        await options.assertCanStart?.();
      } catch (error) {
        if (error instanceof AutomationSchedulerLeaseLostError) {
          try {
            await releaseBackgroundRunBeforeStart(
              runId,
              error.errorCode,
              error.message,
            );
          } catch (cleanupError) {
            console.error(
              "[automations] Could not release the unstarted worker; heartbeat recovery will retry:",
              cleanupError,
            );
          }
        }
        throw error;
      }
      const hardTimeoutMs = Math.min(
        maxHardTimeoutMs,
        options.hardDeadlineAt === undefined
          ? Number.POSITIVE_INFINITY
          : Math.max(1, options.hardDeadlineAt - Date.now()),
      );

      await new Promise<void>((resolve, reject) => {
        const persistOutcome = async (write: () => Promise<void>) => {
          try {
            await write();
          } catch (error) {
            if (error instanceof StaleExecutionFenceError && hardTimedOut) {
              hardTimeoutProjectionRequired = true;
              return;
            }
            reject(error instanceof Error ? error : new Error(String(error)));
            throw error;
          }
        };
        const activeRun = startRun(
          runId,
          thread.id,
          async (send, signal, control) => {
            const loopOpts = {
              engine,
              model,
              systemPrompt:
                systemPrompt + buildRuntimeContextPrompt(runtimeContext),
              tools,
              availableTools,
              messages: engineMessages,
              actions,
              send,
              beforeWrite: control.flushEvents,
              signal,
              threadId: thread.id,
              ownerEmail,
              orgId,
              appId: deps.appId,
              actionCaller: automation.meta.mcpManaged
                ? "mcp"
                : options.actionCaller,
              requireWriteApproval: automation.meta.mcpManaged === true,
              automation: options.actionAutomation,
              ...(options.resume
                ? { recoverCompletedExecutionSteps: true }
                : {}),
              runId,
              turnId,
              maxIterations: automation.meta.maxIterations,
              maxRunInputTokens: automation.meta.maxRunInputTokens,
              reasoningEffort: normalizeReasoningEffortForRequest(
                model,
                automation.meta.reasoningEffort,
              ),
              maxOutputTokens: resolveMainChatMaxOutputTokens(model),
            };
            const execute = async (o: typeof loopOpts = loopOpts) => {
              try {
                return await runAgentLoopDirectWithSoftTimeout(
                  o,
                  softTimeoutMs,
                  { backgroundFunction: true },
                  control,
                  (usage) => {
                    usageRef.current = usage;
                  },
                );
              } catch (error) {
                if (error instanceof AgentLoopAbortedError) {
                  usageRef.current = error.usage;
                }
                throw error;
              }
            };

            let instrumented = false;
            try {
              const { getObservabilityConfig, instrumentAgentLoop } =
                await import("../observability/traces.js");
              const config = await getObservabilityConfig();
              if (config.enabled) {
                instrumented = true;
                usageRef.current = await instrumentAgentLoop({
                  runAgentLoop: (o) => execute(o as typeof loopOpts),
                  loopOpts,
                  runId,
                  threadId: thread.id,
                  userId: ownerEmail,
                  config,
                  spanName: `background_automation_run:${automation.name}`,
                  metadata: {
                    automation: automation.name,
                    automationId: automation.resource.id,
                    trigger: "background_automation",
                    label: usageLabel,
                    scope: orgId ? "organization" : "personal",
                  },
                });
                return;
              }
            } catch (error) {
              if (instrumented) throw error;
            }
            usageRef.current = await execute();
          },
          async (run) => {
            completionRunRef.completionCallbackStarted = true;
            if (hardAbortTimer) {
              clearTimeout(hardAbortTimer);
              hardAbortTimer = null;
            }
            let persistFailure = backgroundAutomationPersistFailure({
              run,
              hardTimedOut,
              hardTimeoutMs,
            });
            const unknownWrite = findUnknownAutomationWrite([
              ...priorEvents,
              ...run.events.map(({ event }) => event),
            ]);
            if (
              unknownWrite &&
              (persistFailure ||
                run.status !== "completed" ||
                backgroundRunTerminalError(run))
            ) {
              persistFailure = {
                message: messages.outcomeUnknown,
                errorCode: automationWorkFailureCode(unknownWrite),
              };
            }
            try {
              responseText = collectFinalResponseTextFromAgentEvents(
                (run.events ?? []).map((entry) => entry.event),
                { fallbackToPreToolText: false },
              );
              if (!persistFailure && run.status === "completed") {
                try {
                  outcome = await confirmAutomationWork(
                    automation,
                    ownerEmail,
                    run,
                    responseText,
                    actions,
                    noOpReason,
                    priorEvents,
                  );
                } catch (error) {
                  const failure = classifyAutomationFailure(error);
                  persistFailure = {
                    message: failure.message,
                    errorCode: failure.code,
                  };
                }
              }
              await persistBackgroundAutomationTurn({
                threadId: thread.id,
                threadTitle,
                prompt: executionPrompt,
                run,
                persistFailure,
              });
              hardTimeoutThreadProjectionSaved = true;
            } catch (err) {
              if (err instanceof StaleExecutionFenceError && hardTimedOut) {
                hardTimeoutProjectionRequired = true;
                return;
              }
              if (!(err instanceof StaleExecutionFenceError)) {
                try {
                  await recordAutomationFailureOutcome(
                    historyId,
                    automation,
                    options,
                    completionRunRef,
                    err,
                  );
                } catch (historyError) {
                  reject(
                    historyError instanceof Error
                      ? historyError
                      : new Error(String(historyError)),
                  );
                  throw historyError;
                }
              }
              reject(err instanceof Error ? err : new Error(String(err)));
              throw err;
            }
            if (persistFailure) {
              run.continuationTerminalEvent = {
                type: "error",
                error: persistFailure.message,
                errorCode: persistFailure.errorCode,
              };
              const failureError = new BackgroundAutomationRunError(
                persistFailure.message,
                persistFailure.errorCode,
              );
              await persistOutcome(() =>
                recordAutomationFailureOutcome(
                  historyId,
                  automation,
                  options,
                  completionRunRef,
                  failureError,
                ),
              );
              if (!hardTimedOut) reject(failureError);
              return;
            }
            if (run.status !== "completed") {
              const cause = backgroundRunTerminalError(run);
              const failureError = new BackgroundAutomationRunError(
                cause?.message ??
                  `Background automation ended with status: ${run.status} and recorded no error detail`,
                cause?.errorCode ?? `background_automation_${run.status}`,
              );
              await persistOutcome(() =>
                recordAutomationFailureOutcome(
                  historyId,
                  automation,
                  options,
                  completionRunRef,
                  failureError,
                ),
              );
              reject(failureError);
              return;
            }
            if (!outcome) {
              const failureError = new BackgroundAutomationRunError(
                messages.noWork,
                "automation_no_confirmed_work",
              );
              await persistOutcome(() =>
                recordAutomationFailureOutcome(
                  historyId,
                  automation,
                  options,
                  completionRunRef,
                  failureError,
                ),
              );
              reject(failureError);
              return;
            }
            await persistOutcome(() =>
              recordRunOutcome(
                historyId,
                completionRunRef.current,
                outcome!.status,
                outcome!.status === "skipped" ? outcome!.reason : undefined,
                undefined,
                true,
                Boolean(options.historyId),
              ),
            );
            resolve();
          },
          {
            softTimeoutMs,
            backgroundFunction: true,
            recoverChunkBoundaries: true,
            dispatchMode: "background",
            turnId,
            runRowAlreadyInserted: true,
            executionLease: true,
            noProgressTimeoutMs: options.noProgressTimeoutMs,
            backgroundNoProgressTimeoutMs:
              options.backgroundNoProgressTimeoutMs,
            model,
            engineName: engine.name,
            userId: ownerEmail,
          },
        );

        void activeRun.finalized.then(
          () => {
            if (completionRunRef.completionCallbackStarted) return;
            const failure = backgroundRunTerminalError(activeRun);
            const unknownWrite = findUnknownAutomationWrite([
              ...priorEvents,
              ...activeRun.events.map(({ event }) => event),
            ]);
            reject(
              new BackgroundAutomationRunError(
                unknownWrite
                  ? messages.outcomeUnknown
                  : (failure?.message ??
                      `Background automation ended with status: ${activeRun.status} and recorded no error detail`),
                unknownWrite
                  ? automationWorkFailureCode(unknownWrite)
                  : (failure?.errorCode ??
                      `background_automation_${activeRun.status}`),
              ),
            );
          },
          (error) =>
            reject(error instanceof Error ? error : new Error(String(error))),
        );

        hardAbortTimer = setTimeout(() => {
          hardAbortTimer = null;
          if (activeRun.status !== "running") return;
          hardTimedOut = true;
          abortRun(runId, "background_automation_hard_timeout");
          const timeoutError = new BackgroundAutomationRunError(
            `Background automation timed out after ${Math.round(hardTimeoutMs / 60_000)} minutes`,
            "background_automation_hard_timeout",
          );
          void activeRun.finalized
            .catch(() => {})
            .then(async () => {
              const unknownWrite = findUnknownAutomationWrite([
                ...priorEvents,
                ...activeRun.events.map(({ event }) => event),
              ]);
              const finalError = unknownWrite
                ? new BackgroundAutomationRunError(
                    messages.outcomeUnknown,
                    automationWorkFailureCode(unknownWrite),
                  )
                : timeoutError;
              if (
                hardTimeoutProjectionRequired ||
                !completionRunRef.completionCallbackStarted
              ) {
                try {
                  if (!hardTimeoutThreadProjectionSaved) {
                    await foldReapedRunIntoThread(runId, {
                      error: finalError.message,
                      errorCode: finalError.errorCode,
                    });
                  }
                  await recordAutomationFailureOutcome(
                    historyId,
                    automation,
                    options,
                    completionRunRef,
                    finalError,
                  );
                } catch (error) {
                  reject(
                    error instanceof Error ? error : new Error(String(error)),
                  );
                  return;
                }
              }
              reject(finalError);
            });
        }, hardTimeoutMs);
      }).finally(async () => {
        if (hardAbortTimer) {
          clearTimeout(hardAbortTimer);
          hardAbortTimer = null;
        }
        await persistUsage();
      });

      if (!outcome) {
        throw new BackgroundAutomationRunError(
          messages.noWork,
          "automation_no_confirmed_work",
        );
      }
      return { ...outcome, responseText, runId };
    },
  );
}
