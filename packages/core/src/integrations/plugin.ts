import {
  defineEventHandler,
  setResponseStatus,
  setResponseHeader,
  getMethod,
  getQuery,
  sendRedirect,
} from "h3";
import { createError, getRequestHeader, isError } from "h3";
import type { EventHandler } from "h3";

import { isTrustedLocalRequest } from "../a2a/auth-policy.js";
import {
  AGENT_BACKGROUND_PROCESSOR_FIELD,
  AGENT_BACKGROUND_PROCESSOR_INTEGRATION,
  isInBackgroundFunctionRuntime,
} from "../agent/durable-background.js";
import { abortRun } from "../agent/run-manager.js";
import { AppConfigurationError, getAppConfig } from "../app-config/index.js";
import { isServerlessRuntime } from "../db/client.js";
import {
  getOrgContext,
  getOrgScopeResolutionError,
  hasForbiddenOrgScope,
  hasOrgScopeResolutionUnavailable,
} from "../org/context.js";
import { isOrgMember } from "../org/membership.js";
import { canManageDeploymentWithoutOrg } from "../org/orgless-access.js";
import { canManageOrg } from "../org/permissions.js";
import { loadResourcesForPrompt } from "../server/agent-chat-plugin.js";
import { withConfiguredAppBasePath } from "../server/app-base-path.js";
import {
  getSession,
  SessionResolutionUnavailableError,
} from "../server/auth.js";
import { registerBackgroundJobStop } from "../server/background-jobs.js";
import { FRAMEWORK_ROUTE_PREFIX } from "../server/core-routes-plugin.js";
import {
  hasDeploymentMessagingBotCredentials,
  resolveSecret,
} from "../server/credential-provider.js";
import {
  getH3App,
  markDefaultPluginProvided,
} from "../server/framework-request-handler.js";
import {
  decodeOAuthState,
  encodeOAuthState,
  logOAuthStateDecodeFailure,
  oauthCallbackResponse,
  oauthErrorPage,
  resolveOAuthRedirectUri,
} from "../server/google-oauth.js";
import { readBody } from "../server/h3-helpers.js";
import {
  startIntervalJob,
  type IntervalJobHandle,
} from "../server/interval-job.js";
import { readOrgMemberRole } from "../server/personal-provider-key-policy.js";
import {
  PRIVILEGED_OPERATION_REFUSED_MESSAGE,
  privilegedRequestRefusal,
  refusesPrivilegedOAuthCallback,
} from "../server/privileged-operation.js";
import { runWithRequestContext } from "../server/request-context.js";
import { resolveSelfDispatchBaseUrl } from "../server/self-dispatch.js";
import { sessionResolutionFailure } from "../server/session-resolution-errors.js";
import { ForbiddenError } from "../sharing/errors.js";
import { dispatchAutomationWebhookTask } from "../triggers/dispatcher.js";
import {
  AUTOMATION_WEBHOOK_PLATFORM,
  type AutomationWebhookTaskPayload,
} from "../triggers/webhook.js";
import {
  processA2AContinuationById,
  processDueA2AContinuations,
  reconcileTerminalA2AParentIfDisabled,
  recoverA2AContinuationAfterProcessorFailure,
  recoverDueA2AContinuations,
} from "./a2a-continuation-processor.js";
import { getA2AContinuationTaskOutcome } from "./a2a-continuations-store.js";
import { mergeIntegrationAdapters } from "./adapter-overrides.js";
import { discordAdapter } from "./adapters/discord.js";
import { emailAdapter } from "./adapters/email.js";
import { googleDocsAdapter } from "./adapters/google-docs.js";
import { microsoftTeamsAdapter } from "./adapters/microsoft-teams.js";
import { slackAdapter } from "./adapters/slack.js";
import { telegramAdapter } from "./adapters/telegram.js";
import { whatsappAdapter } from "./adapters/whatsapp.js";
import { withBotReplyCredentials } from "./bot-reply-credentials.js";
import {
  createComputerApprovalRequest,
  decideComputerApproval,
  listComputerApprovalsForOwner,
} from "./computer-supervision-store.js";
import { ComputerSupervisionError } from "./computer-supervision.js";
import { getIntegrationConfig, saveIntegrationConfig } from "./config-store.js";
import { claimIntegrationControl } from "./controls-store.js";
import {
  startGoogleDocsPoller,
  stopGoogleDocsPoller,
  handlePushNotification,
  verifyGoogleDocsPushNotification,
} from "./google-docs-poller.js";
import {
  IntegrationIdentityDeclinedError,
  resolveDefaultIntegrationExecutionContext,
} from "./identity.js";
import {
  disconnectIntegrationInstallation,
  listIntegrationInstallations,
  resolveIntegrationTokenBundle,
  updateIntegrationInstallation,
  upsertIntegrationInstallation,
} from "./installations-store.js";
import { recoverDueIntegrationCampaigns } from "./integration-campaign-recovery.js";
import {
  claimIntegrationCampaignDeliveryForTask,
  completeIntegrationCampaignTaskAfterA2A,
  completeIntegrationCampaignTask,
  failIntegrationCampaignTaskDeliveryContainment,
  failDisabledIntegrationCampaignTask,
  failIntegrationCampaign,
  refreshIntegrationCampaignTaskA2AReceiptRetry,
  terminalizeIntegrationCampaignForTask,
  transitionIntegrationCampaignTaskToA2AReceiptRetry,
  transitionIntegrationCampaignTaskToDeliveryRetry,
  waitForA2AIntegrationCampaign,
} from "./integration-campaigns-store.js";
import {
  dispatchPendingIntegrationTask,
  INTEGRATION_CAMPAIGN_PROCESSOR_FIELD,
  INTEGRATION_RETRY_SWEEP_TOKEN_SUBJECT,
  integrationDispatchScopeValue,
  isInIntegrationRecoveryRuntime,
  isIntegrationDurableDispatchEnabledForTask,
  isIntegrationDurableDispatchExplicitlyDisabledForTask,
} from "./integration-durable-dispatch.js";
import { queueIntegrationFailureNotice } from "./integration-failure-notice.js";
import {
  forgetIntegrationMemory,
  integrationMemoryActions,
  listIntegrationMemory,
  rememberForIntegrationScope,
} from "./integration-memory.js";
import { extractBearerToken, verifyInternalToken } from "./internal-token.js";
import {
  setMountedChannels,
  type MountedChannels,
} from "./mounted-channels.js";
import {
  retryStuckPendingTasks,
  startPendingTasksRetryJob,
  stopPendingTasksRetryJob,
} from "./pending-tasks-retry-job.js";
import {
  claimPendingTask,
  getNextPendingTaskForThread,
  getPendingTask,
  insertPendingTask,
  isDuplicateEventError,
  MAX_PENDING_TASK_ATTEMPTS,
  MAX_RECOVERABLE_PENDING_TASK_AGE_MS,
  markTaskCompleted,
  markTaskDeliveryRetryable,
  markTaskFailed,
  markTaskRetryable,
  stageTaskDeliveryPayload,
  type PendingTask,
} from "./pending-tasks-store.js";
import {
  claimNextComputerCommand,
  claimNextRemoteCommand,
  enqueueComputerCommand,
  enqueueRemoteCommand as enqueueRemoteCommandRow,
  isRemoteCommandKind,
  listRemoteCommandsForOwner,
  updateRemoteCommandResult,
} from "./remote-commands-store.js";
import {
  authenticateRemoteDeviceToken,
  createRemoteDevice,
  getRemoteComputerCapabilities,
  getRemoteExecutionCapabilities,
  getRemoteDeviceForOwner,
  listRemoteDevicesForOwner,
  revokeRemoteDeviceForOwner,
  toPublicRemoteDevice,
  unregisterRemoteDevice,
  updateRemoteDeviceDetails,
} from "./remote-devices-store.js";
import {
  startRemotePushDeliveryJob,
  stopRemotePushDeliveryJob,
} from "./remote-push-delivery-job.js";
import {
  listRemotePushNotificationsForOwner,
  listRemotePushRegistrationsForOwner,
  queueRemotePushNotifications,
  toPublicRemotePushRegistration,
  unregisterRemotePushRegistrationForOwner,
  upsertRemotePushRegistration,
} from "./remote-push-store.js";
import {
  startRemoteCommandsRetryJob,
  stopRemoteCommandsRetryJob,
} from "./remote-retry-job.js";
import {
  insertRemoteRunEvents,
  listRemoteRunEvents,
} from "./remote-run-events-store.js";
import type {
  ComputerCommandEnvelope,
  ComputerOperationClass,
  RemoteCommand,
  RemoteCommandKind,
  RemoteDevice,
  RemoteExecutionCapabilities,
} from "./remote-types.js";
import {
  integrationRequestContext,
  resolveIntegrationRequestScope,
  type IntegrationRequestScope,
} from "./request-scope.js";
import { listIntegrationScopes, saveIntegrationScope } from "./scope-store.js";
import { buildSlackAgentManifest } from "./slack-manifest.js";
import {
  assertSlackInstallAccess,
  buildSlackAuthorizeUrl,
  exchangeSlackOAuthCode,
  slackOAuthResponseToInstallation,
  testSlackAuth,
} from "./slack-oauth.js";
import {
  SLACK_USER_INSTALL_APP,
  installSlackUserGrant,
  resolveSlackUserInstallGate,
  slackUserInstallOperationId,
} from "./slack-user-install.js";
import {
  SLACK_USER_READ_SCOPES,
  buildSlackUserAuthorizeUrl,
} from "./slack-user-oauth.js";
import { getTaskQueueStats } from "./task-queue-stats.js";
import type {
  PlatformAdapter,
  IntegrationsPluginOptions,
  IntegrationStatus,
  IntegrationExecutionContext,
  IncomingMessage,
  PlatformDeliveryReceipt,
} from "./types.js";
import {
  listIntegrationUsageBudgets,
  saveIntegrationUsageBudget,
} from "./usage-budget-store.js";
import {
  handleWebhook,
  integrationResponseIdempotencyKey,
  processIntegrationTask,
  recordIntegrationResponseDelivery,
  type IntegrationResponseDeliveryTaskPayload,
} from "./webhook-handler.js";

type NitroPluginDef = (nitroApp: any) => void | Promise<void>;

let a2aContinuationJob: IntervalJobHandle | null = null;
let a2aContinuationStartupTimer: ReturnType<typeof setTimeout> | null = null;
const A2A_CONTINUATION_SWEEP_INTERVAL_MS = 60_000;
const INTEGRATION_DELIVERY_LEASE_MS = 2 * 60_000;

async function checkpointIntegrationDeliveryRetry(
  task: PendingTask,
  payload: string,
  errorMessage: string,
  event: unknown,
  campaignLease?: {
    campaignId: string;
    runId: string;
    leaseToken: string;
    campaignStatus: "completed" | "failed" | "waiting-a2a";
  },
): Promise<"requeued" | "superseded"> {
  let terminalStatus: "completed" | "failed" | undefined;
  let confirmedReceipt = false;
  let awaitingA2ACompletion = false;
  try {
    const parsed = JSON.parse(
      payload,
    ) as Partial<IntegrationResponseDeliveryTaskPayload>;
    terminalStatus = parsed.campaignTerminalStatus;
    confirmedReceipt = parsed.deliveryReceipt?.status === "delivered";
    awaitingA2ACompletion = parsed.awaitingA2ACompletion === true;
  } catch {}
  if (awaitingA2ACompletion) {
    if (campaignLease && campaignLease.campaignStatus !== "waiting-a2a") {
      throw new Error("A2A receipt retry lease has the wrong custody mode");
    }
    const transitioned = campaignLease
      ? await transitionIntegrationCampaignTaskToA2AReceiptRetry(task.id, {
          payload,
          errorMessage,
          campaignId: campaignLease.campaignId,
          runId: campaignLease.runId,
          leaseToken: campaignLease.leaseToken,
          nextRunAt: Date.now() + 15_000,
        })
      : await refreshIntegrationCampaignTaskA2AReceiptRetry(task.id, {
          payload,
          errorMessage,
        });
    if (!transitioned) return "superseded";
    await dispatchPendingIntegrationTask({
      taskId: task.id,
      task: {
        platform: task.platform,
        externalThreadId: task.externalThreadId,
        platformContext: task.dispatchScope
          ? { channelId: task.dispatchScope }
          : undefined,
      },
      event,
      baseUrl: getBaseUrl(event),
      campaignContinuation: true,
      allowPortableConfirmedReceiptReconciliation: confirmedReceipt,
    });
    return "requeued";
  }
  if (terminalStatus && !campaignLease && !confirmedReceipt) {
    throw new Error("Campaign delivery retry is missing its lease");
  }
  if (terminalStatus && campaignLease) {
    if (terminalStatus !== campaignLease.campaignStatus) {
      throw new Error(
        "Campaign delivery retry status does not match its lease",
      );
    }
    const transitioned = await transitionIntegrationCampaignTaskToDeliveryRetry(
      task.id,
      {
        payload,
        errorMessage,
        campaignStatus: campaignLease.campaignStatus,
        campaignId: campaignLease.campaignId,
        runId: campaignLease.runId,
        leaseToken: campaignLease.leaseToken,
      },
    );
    if (!transitioned) {
      return "superseded";
    }
  } else {
    await markTaskDeliveryRetryable(task.id, payload, errorMessage);
  }
  await dispatchPendingIntegrationTask({
    taskId: task.id,
    task: {
      platform: task.platform,
      externalThreadId: task.externalThreadId,
      platformContext: task.dispatchScope
        ? { channelId: task.dispatchScope }
        : undefined,
    },
    event,
    baseUrl: getBaseUrl(event),
  });
  return "requeued";
}

async function containFailedDeliveryTransition(
  task: PendingTask,
  errorMessage: string,
  event: unknown,
): Promise<void> {
  const contained = await failIntegrationCampaignTaskDeliveryContainment(
    task.id,
    errorMessage,
  );
  if (!contained) {
    throw new Error("Delivery containment lost pending-task custody");
  }
  const nextTask = await getNextPendingTaskForThread(
    task.platform,
    task.externalThreadId,
  );
  if (!nextTask) return;
  await dispatchPendingIntegrationTask({
    taskId: nextTask.id,
    task: {
      platform: task.platform,
      externalThreadId: task.externalThreadId,
      platformContext: nextTask.dispatchScope
        ? { channelId: nextTask.dispatchScope }
        : undefined,
    },
    event,
    baseUrl: getBaseUrl(event),
  });
}

function startA2AContinuationRetryJob(
  adapters: Map<string, PlatformAdapter>,
): void {
  if (a2aContinuationJob || a2aContinuationStartupTimer) return;
  a2aContinuationStartupTimer = setTimeout(() => {
    a2aContinuationStartupTimer = null;
    a2aContinuationJob = startIntervalJob(
      () => processDueA2AContinuations({ adapters }),
      {
        intervalMs: A2A_CONTINUATION_SWEEP_INTERVAL_MS,
        onError: (err) => {
          console.error(
            "[integrations] A2A continuation retry job failed:",
            err,
          );
        },
      },
    );
  }, 10_000);
  a2aContinuationStartupTimer.unref?.();
  registerBackgroundJobStop(stopA2AContinuationRetryJob);
}

async function stopA2AContinuationRetryJob(): Promise<void> {
  if (a2aContinuationStartupTimer) {
    clearTimeout(a2aContinuationStartupTimer);
    a2aContinuationStartupTimer = null;
  }
  const running = a2aContinuationJob;
  a2aContinuationJob = null;
  if (running) await running.stop();
}

export const BUILT_IN_INTEGRATION_ADAPTER_FACTORIES = Object.freeze([
  { platform: "slack", create: slackAdapter },
  { platform: "telegram", create: telegramAdapter },
  { platform: "whatsapp", create: whatsappAdapter },
  { platform: "microsoft-teams", create: microsoftTeamsAdapter },
  { platform: "discord", create: discordAdapter },
  { platform: "google-docs", create: googleDocsAdapter },
  { platform: "email", create: emailAdapter },
] as const satisfies ReadonlyArray<{
  platform: string;
  create: () => PlatformAdapter;
}>);

export const BUILT_IN_INTEGRATION_ADAPTER_IDS = Object.freeze(
  BUILT_IN_INTEGRATION_ADAPTER_FACTORIES.map(({ platform }) => platform),
);

export function createBuiltInIntegrationAdapters(): PlatformAdapter[] {
  return BUILT_IN_INTEGRATION_ADAPTER_FACTORIES.map(({ create }) => create());
}

export function applyConfiguredPlatformAllowList(
  adapters: PlatformAdapter[],
): PlatformAdapter[] {
  const allowed = getAppConfig().integrations.platforms;
  if (!allowed) return adapters;
  const available = new Set(adapters.map((adapter) => adapter.platform));
  const unknown = allowed.filter((platform) => !available.has(platform));
  if (unknown.length > 0) {
    throw new AppConfigurationError(
      `[agent-native] integrations.platforms names ${unknown.join(", ")}, which no mounted adapter provides. ` +
        `Available: ${[...available].join(", ") || "(none)"}.`,
    );
  }
  const allowedSet = new Set(allowed);
  return adapters.filter((adapter) => allowedSet.has(adapter.platform));
}

const INTEGRATION_SYSTEM_PROMPT = `You are an AI agent responding via a messaging platform integration (Slack, Microsoft Teams, Discord interactions, Telegram, WhatsApp, etc.).

You have the same capabilities as the web chat agent. Use your tools to help the user.

Keep responses concise — messaging platforms have character limits and users expect shorter replies than in a web interface. Use markdown sparingly (bold and lists are fine, but avoid complex formatting that may not render well on all platforms).

If a task requires many steps, summarize what you did rather than streaming every detail.`;

type RemoteCodeCommandEnvelope = {
  kind?: unknown;
  ownerEmail?: unknown;
  orgId?: unknown;
  command?: unknown;
  source?: unknown;
};

type IntegrationCredentialContext = {
  userEmail: string;
  orgId?: string;
  orgScope?: "personal";
  defaultAgentEngineScope?: "deployment";
  isIntegrationCaller?: boolean;
  skipUserScopeSecrets?: boolean;
};

const REMOTE_DEVICE_ONLINE_MS = 90_000;

const DECLINE_NOTICE_DEDUPE_TTL_MS = 5 * 60 * 1_000;
const SYSTEM_NOTICE_DEDUPE_TTL_MS = 24 * 60 * 60 * 1_000;

type IntegrationSystemNoticeTaskPayload = {
  kind: "system-notice";
  incoming: IncomingMessage;
  text: string;
  dedupeKey?: string;
  dedupeTtlMs?: number;
};

function systemNoticeEventKey(
  dedupeKey: string,
  ttlMs: number,
  now = Date.now(),
): string {
  return `system-notice:${dedupeKey}:${Math.floor(now / ttlMs)}`;
}

export async function enqueueRemoteCommand(
  envelope: RemoteCodeCommandEnvelope,
): Promise<Record<string, unknown>> {
  const ownerEmail = readString(envelope.ownerEmail);
  if (!ownerEmail) throw new Error("ownerEmail is required");
  const hasOrgId = Object.prototype.hasOwnProperty.call(envelope, "orgId");
  const orgId = hasOrgId ? (readString(envelope.orgId) ?? null) : undefined;
  const command = readObject(envelope.command);
  if (!command) throw new Error("command is required");
  const commandType = readString(command.type);
  const commands = await listRemoteCommandsForOwner({
    ownerEmail,
    ...(hasOrgId ? { orgId } : {}),
    limit: 50,
  });

  if (commandType === "list") {
    return {
      ok: true,
      runs: commands.map(remoteCommandToRunSummary).filter(Boolean),
      hostOnline: await hasOnlineRemoteDevice(ownerEmail, orgId),
    };
  }

  if (commandType === "status") {
    const runRef = readString(command.runRef);
    const run = runRef
      ? commands.map(remoteCommandToRunSummary).find((item) => {
          const candidate = item as Record<string, unknown>;
          return candidate.id === runRef || candidate.runId === runRef;
        })
      : undefined;
    const hostOnline = await hasOnlineRemoteDevice(ownerEmail, orgId);
    return {
      ok: true,
      hostOnline,
      hostStatus: hostOnline ? "online" : "offline",
      ...(run ? { run } : {}),
    };
  }

  const devices = await listRemoteDevicesForOwner({
    ownerEmail,
    ...(hasOrgId ? { orgId } : {}),
    status: "active",
    limit: 10,
  });
  const requestedDeviceId =
    readString(command.hostId) ?? readString(command.deviceId);
  const device = requestedDeviceId
    ? devices.find((candidate) => candidate.id === requestedDeviceId)
    : devices[0];
  if (requestedDeviceId && !device) {
    return {
      ok: false,
      hostOnline: false,
      hostStatus: "offline",
      error: "The requested execution host is not paired with this account.",
    };
  }
  if (!device) {
    return {
      ok: false,
      hostOnline: false,
      hostStatus: "offline",
      error: "No paired computer is available for code-agent commands.",
    };
  }

  const source = readObject(envelope.source);
  const kind = remoteCodeCommandKind(commandType);
  if (!kind) throw new Error(`Unsupported code-agent command: ${commandType}`);
  const row = await enqueueRemoteCommandRow({
    deviceId: device.id,
    ownerEmail,
    orgId: device.orgId ?? orgId ?? null,
    kind,
    params: remoteCodeCommandParams(command),
    platform: readString(source?.platform) ?? null,
    externalThreadId: readString(source?.externalThreadId) ?? null,
  });
  const hostOnline = isRemoteDeviceOnline(device);
  return {
    ok: true,
    commandId: row.id,
    requestId: row.id,
    hostOnline,
    hostStatus: hostOnline ? "online" : "offline",
    message:
      commandType === "create"
        ? hostOnline
          ? `Queued code run (${row.id}).`
          : `Queued code run (${row.id}). Your computer looks offline or asleep, so it will pick this up when it wakes.`
        : undefined,
  };
}

function remoteCodeCommandKind(
  commandType: string | undefined,
): RemoteCommandKind | null {
  switch (commandType) {
    case "create":
      return "create-run";
    case "continue":
      return "append-followup";
    case "approve":
      return "approve";
    case "deny":
      return "deny";
    case "stop":
      return "stop";
    default:
      return null;
  }
}

function remoteCodeCommandParams(
  command: Record<string, unknown>,
): Record<string, unknown> {
  const type = readString(command.type);
  if (type === "create") {
    return {
      prompt: readString(command.prompt) ?? "",
      title: readString(command.title),
      cwd: readString(command.cwd),
      goalId: readString(command.goalId) ?? "task",
      permissionMode: readString(command.permissionMode),
      engine: readString(command.engine),
      model: readString(command.model),
      effort: readString(command.effort),
      reasoningEffort: readString(command.reasoningEffort),
      runId: readString(command.runId),
      workload: readString(command.workload) ?? "code-agent",
      metadata: readObject(command.metadata) ?? undefined,
    };
  }
  if (type === "continue") {
    return {
      runId: readString(command.runRef) ?? readString(command.runId),
      prompt: readString(command.text) ?? readString(command.prompt),
      permissionMode: readString(command.permissionMode),
    };
  }
  if (type === "approve" || type === "deny") {
    const id = readString(command.approvalId) ?? readString(command.runId);
    return { runId: id, approvalId: id };
  }
  if (type === "stop") {
    return { runId: readString(command.runRef) ?? readString(command.runId) };
  }
  return {};
}

function enqueueBodyToRemoteCodeCommand(
  body: Record<string, unknown>,
): Record<string, unknown> | null {
  const direct = readObject(body.command);
  if (body.kind === "code-agent" && direct) return direct;

  const operation = readString(body.operation) ?? readString(body.type);
  const payload = readObject(body.payload) ?? body;
  if (!operation?.startsWith("code-agent.")) return null;

  if (operation === "code-agent.run.create") {
    return {
      type: "create",
      prompt: payload.prompt,
      title: payload.title,
      hostId: payload.hostId,
      deviceId: payload.deviceId,
      cwd: payload.cwd,
      goalId: payload.goalId,
      permissionMode: payload.permissionMode,
      engine: payload.engine,
      model: payload.model,
      effort: payload.effort,
      reasoningEffort: payload.reasoningEffort,
      runId: payload.runId,
      workload: payload.workload,
      metadata: payload.metadata,
    };
  }
  if (operation === "code-agent.run.follow-up") {
    return {
      type: "continue",
      runRef: payload.runId,
      text: payload.prompt ?? payload.message,
      hostId: payload.hostId,
      deviceId: payload.deviceId,
      permissionMode: payload.permissionMode,
    };
  }
  if (operation === "code-agent.pending-command.decide") {
    return {
      type: payload.decision === "deny" ? "deny" : "approve",
      approvalId: payload.commandId ?? payload.runId,
      runId: payload.runId,
      hostId: payload.hostId,
      deviceId: payload.deviceId,
    };
  }
  if (operation === "code-agent.run.stop") {
    return {
      type: "stop",
      runRef: payload.runId,
      hostId: payload.hostId,
      deviceId: payload.deviceId,
    };
  }
  return null;
}

function remoteCommandToRunSummary(
  command: RemoteCommand,
): Record<string, unknown> | null {
  const result = readObject(command.result);
  const nestedResult = readObject(result?.result) ?? result;
  const run = readObject(nestedResult?.run);
  if (run) {
    return {
      ...run,
      commandId: command.id,
      hostId: command.deviceId,
      status: readString(run.status) ?? command.status,
      updatedAt: readString(run.updatedAt) ?? command.updatedAt,
    };
  }
  if (command.kind !== "create-run") return null;
  const params = readObject(command.params) ?? {};
  return {
    id: command.id,
    runId: command.id,
    hostId: command.deviceId,
    title:
      readString(params.title) ?? readString(params.prompt) ?? "Queued run",
    prompt: readString(params.prompt),
    status: command.status === "failed" ? "errored" : "queued",
    createdAt: command.createdAt,
    updatedAt: command.updatedAt,
    metadata: { remoteCommandId: command.id },
  };
}

function readObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function isRemoteDeviceOnline(device: { lastSeenAt: number | null }): boolean {
  return typeof device.lastSeenAt === "number"
    ? Date.now() - device.lastSeenAt <= REMOTE_DEVICE_ONLINE_MS
    : false;
}

async function hasOnlineRemoteDevice(
  ownerEmail: string,
  orgId: string | null | undefined,
): Promise<boolean> {
  const hasOrgId = orgId !== undefined;
  const devices = await listRemoteDevicesForOwner({
    ownerEmail,
    ...(hasOrgId ? { orgId } : {}),
    status: "active",
    limit: 10,
  });
  return devices.some(isRemoteDeviceOnline);
}

function remoteDeviceToHost(device: RemoteDevice): Record<string, unknown> {
  const online = device.status === "active" && isRemoteDeviceOnline(device);
  const executionCapabilities = getRemoteExecutionCapabilities(device);
  const capabilities = [
    ...(executionCapabilities?.workloads ?? []).map(
      (workload) => `workload:${workload}`,
    ),
    ...(executionCapabilities?.engines ?? []).map(
      (engine) => `engine:${engine}`,
    ),
    ...(executionCapabilities?.acceptsScheduledWork ? ["scheduled-task"] : []),
    ...(executionCapabilities?.acceptsPortalHandoffs ? ["portal"] : []),
    ...(device.metadata?.computerCapabilities ? ["computer"] : []),
  ];
  return {
    id: device.id,
    name: device.label,
    label: device.label,
    status:
      device.status === "active" ? (online ? "online" : "offline") : "revoked",
    lastSeenAt: device.lastSeenAt
      ? new Date(device.lastSeenAt).toISOString()
      : undefined,
    platform: device.platform ?? "desktop",
    appVersion: device.appVersion ?? undefined,
    hostName: device.hostName ?? undefined,
    capabilities,
    executionCapabilities: executionCapabilities ?? undefined,
    metadata: device.metadata ?? undefined,
    device: toPublicRemoteDevice(device),
  };
}

function mountedPathParts(event: any, mountSuffix: string): string[] {
  const rawPath = String(
    event.path ?? event.url?.pathname ?? event.node?.req?.url ?? "/",
  ).split("?")[0];
  const normalized = rawPath.replace(/^\/+/, "");
  const marker = mountSuffix.replace(/^\/+/, "");
  const markerIndex = normalized.indexOf(marker);
  const suffix =
    markerIndex >= 0
      ? normalized.slice(markerIndex + marker.length)
      : normalized;
  return suffix
    .split("/")
    .filter(Boolean)
    .map((part) => decodeURIComponent(part));
}

function remoteCommandPushPayload(
  command: RemoteCommand,
): Record<string, unknown> {
  const status = command.status;
  const title =
    status === "completed"
      ? "Remote run completed"
      : status === "failed"
        ? "Remote run failed"
        : "Remote run updated";
  const body =
    status === "completed"
      ? "Open Agent-Native to review the result."
      : status === "failed"
        ? "Open Agent-Native to review the failure."
        : "Open Agent-Native to review the latest status.";
  return {
    title,
    body,
    commandId: command.id,
    hostId: command.deviceId,
    kind: command.kind,
    status,
    updatedAt: command.updatedAt,
  };
}

export function createIntegrationsPlugin(
  options?: IntegrationsPluginOptions,
): NitroPluginDef {
  if (
    options?.adapters !== undefined &&
    options.adapterOverrides !== undefined
  ) {
    throw new Error(
      "Choose either adapters for full replacement or adapterOverrides for per-platform customization.",
    );
  }
  return async (nitroApp: any) => {
    markDefaultPluginProvided(nitroApp, "integrations");
    const adapters = applyConfiguredPlatformAllowList(
      options?.adapters ??
        mergeIntegrationAdapters(
          createBuiltInIntegrationAdapters(),
          options?.adapterOverrides,
        ),
    );
    const adapterMap = new Map<string, PlatformAdapter>();
    for (const adapter of adapters) {
      adapterMap.set(adapter.platform, adapter);
    }

    const model = options?.model;
    const getApiKey = () => options?.apiKey ?? "";

    const baseSystemPrompt = options?.systemPrompt ?? INTEGRATION_SYSTEM_PROMPT;

    const localActions = options?.actions ?? {};
    let callAgentEntry: Record<string, unknown> = {};
    try {
      if (options?.callAgent !== false) {
        const mod = await import("../scripts/call-agent.js");
        callAgentEntry = {
          "call-agent": {
            tool: mod.tool,
            run: (args: Record<string, string>, context: unknown) =>
              mod.run(args, context as any, options?.appId),
          },
        };
      }
    } catch {
      // call-agent script not available — skip
    }
    const actions = {
      ...integrationMemoryActions(),
      ...localActions,
      ...callAgentEntry,
    } as typeof localActions;
    const initialToolNames = options?.initialToolNames
      ? [...options.initialToolNames]
      : Object.keys(localActions);

    const h3 = getH3App(nitroApp);
    const P = `${FRAMEWORK_ROUTE_PREFIX}/integrations`;
    let googleDocsPollerTransition: Promise<void> = Promise.resolve();
    const runGoogleDocsPollerTransition = (
      operation: () => Promise<void>,
    ): Promise<void> => {
      const previous = googleDocsPollerTransition;
      let release!: () => void;
      googleDocsPollerTransition = new Promise<void>((resolve) => {
        release = resolve;
      });
      return previous
        .catch(() => undefined)
        .then(operation)
        .finally(release);
    };
    const createGoogleDocsPollerOptions = (
      ownerEmail: string,
      requestBaseUrl?: string,
    ) => {
      const configuredBaseUrl = getAppConfig().integrations.webhookBaseUrl;
      const baseUrl = configuredBaseUrl || requestBaseUrl;
      const webhookUrl = baseUrl
        ? `${withConfiguredAppBasePath(baseUrl)}${P}/google-docs/webhook`
        : undefined;

      return {
        systemPrompt: baseSystemPrompt,
        actions,
        initialToolNames,
        model: model ?? "",
        apiKey: getApiKey(),
        ownerEmail,
        webhookUrl,
      };
    };

    async function integrationOwnerOrgId(
      ownerEmail: string | undefined,
    ): Promise<string | null> {
      const owner = ownerEmail?.trim();
      if (!owner) return null;
      const scope = await resolveIntegrationRequestScope({
        ownerEmail: owner,
        principalType: "user",
      });
      return scope.orgId ?? null;
    }

    function storedIntegrationOwnerOrgId(
      config: Awaited<ReturnType<typeof getIntegrationConfig>>,
    ): string | null | undefined {
      const stored = config?.configData.ownerOrgId;
      return typeof stored === "string" || stored === null ? stored : undefined;
    }

    async function assertCanReplaceIntegrationOwner(
      platform: string,
      actorEmail: string | undefined,
    ): Promise<string | null | undefined> {
      const existing = await getIntegrationConfig(platform);
      const existingOwner = existing?.owner?.trim();
      const actor = actorEmail?.trim().toLowerCase() ?? "";
      if (!existingOwner) {
        if (
          !hasDeploymentMessagingBotCredentials(platform) ||
          canManageDeploymentWithoutOrg(actor)
        ) {
          return undefined;
        }
        throw createError({
          statusCode: 403,
          message: `${platform} uses this deployment's bot, so a deployment admin has to turn it on or off first.`,
        });
      }
      const storedOrgId = storedIntegrationOwnerOrgId(existing);
      if (actor) {
        if (typeof storedOrgId === "string") {
          if (canManageOrg(await readOrgMemberRole(storedOrgId, actor))) {
            return storedOrgId;
          }
        } else if (actor === existingOwner.toLowerCase()) {
          return storedOrgId;
        }
        if (canManageDeploymentWithoutOrg(actor)) return undefined;
      }
      throw createError({
        statusCode: 403,
        message: `${platform} is managed by another organization on this deployment.`,
      });
    }

    const channels: MountedChannels = {
      adapters,
      webhookUrl: (baseUrl, platform) => `${baseUrl}${P}/${platform}/webhook`,
      async setEnabled(platform, enabled, { actorEmail, baseUrl }) {
        const recordedOrgId = await assertCanReplaceIntegrationOwner(
          platform,
          actorEmail,
        );
        const ownerOrgId =
          recordedOrgId === undefined
            ? await integrationOwnerOrgId(actorEmail)
            : recordedOrgId;
        if (platform === "google-docs") {
          if (enabled) {
            const ownerEmail = actorEmail?.trim();
            if (!ownerEmail) {
              throw new Error(
                "Google Docs requires a signed-in owner to start polling.",
              );
            }
            await saveIntegrationConfig(
              platform,
              { enabled, ownerOrgId },
              "default",
              ownerEmail,
            );
            await runGoogleDocsPollerTransition(() =>
              startGoogleDocsPoller(
                createGoogleDocsPollerOptions(ownerEmail, baseUrl),
              ),
            );
          } else {
            await saveIntegrationConfig(
              platform,
              { enabled, ownerOrgId },
              "default",
              actorEmail,
            );
            await runGoogleDocsPollerTransition(stopGoogleDocsPoller);
          }
          return;
        }
        await saveIntegrationConfig(
          platform,
          { enabled, ownerOrgId },
          "default",
          actorEmail,
        );
      },
      async registerWebhook(platform, baseUrl) {
        if (platform !== "telegram") {
          return { ok: true, message: "No setup required" };
        }
        const webhookUrl = channels.webhookUrl(baseUrl, "telegram");
        const token = await resolveSecret("TELEGRAM_BOT_TOKEN");
        const webhookSecret = await resolveSecret("TELEGRAM_WEBHOOK_SECRET");
        if (!token || !webhookSecret) {
          return {
            ok: false,
            statusCode: 400,
            error:
              "TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET must be configured before webhook setup.",
          };
        }
        if (!/^[A-Za-z0-9_-]{1,256}$/.test(webhookSecret)) {
          return {
            ok: false,
            statusCode: 400,
            error:
              "TELEGRAM_WEBHOOK_SECRET must be 1–256 characters and contain only letters, digits, '_' and '-'.",
          };
        }
        try {
          const res = await fetch(
            `https://api.telegram.org/bot${token}/setWebhook`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                url: webhookUrl,
                secret_token: webhookSecret,
              }),
              signal: AbortSignal.timeout(10_000),
            },
          );
          const body = await res.text();
          type TelegramSetWebhookResponse = {
            ok?: boolean;
            description?: string;
            error_code?: number;
            parameters?: {
              retry_after?: number;
              [key: string]: unknown;
            };
            [key: string]: unknown;
          };
          let data: TelegramSetWebhookResponse | null = null;
          try {
            const parsed = JSON.parse(body);
            if (parsed && typeof parsed === "object") {
              data = parsed as TelegramSetWebhookResponse;
            }
          } catch {
            // Keep provider and proxy failures distinguishable from a successful setup.
            data = null;
          }
          const isMalformedPayload =
            data === null || typeof data.ok !== "boolean";
          if (!res.ok || data?.ok !== true) {
            console.error(
              `[telegram] setWebhook failed (${res.status}): ${data?.description ?? body}`,
            );
            const isRateLimit = res.status === 429 || data?.error_code === 429;
            const isDependencyFailure =
              res.status >= 500 ||
              res.status === 408 ||
              isMalformedPayload ||
              (typeof data?.error_code === "number" && data.error_code >= 500);
            const statusCode = isRateLimit
              ? 429
              : isDependencyFailure
                ? 424
                : 422;
            const upstreamStatus =
              isRateLimit || isDependencyFailure ? res.status : undefined;
            const retryAfterSeconds =
              typeof data?.parameters?.retry_after === "number" &&
              Number.isInteger(data.parameters.retry_after) &&
              data.parameters.retry_after > 0
                ? data.parameters.retry_after
                : undefined;
            const description =
              data?.description ??
              (isMalformedPayload && res.ok
                ? "invalid response"
                : `HTTP ${res.status}`);
            return {
              ok: false,
              statusCode,
              error: `Telegram setWebhook failed: ${description}`,
              ...(upstreamStatus !== undefined ? { upstreamStatus } : {}),
              ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
            };
          }
          return { ok: true, webhookUrl, result: data };
        } catch (err: any) {
          console.error(`[telegram] setWebhook request error: ${err.message}`);
          return {
            ok: false,
            statusCode: 424,
            error: "Telegram setWebhook request failed",
          };
        }
      },
    };
    setMountedChannels(channels);

    const allowedPlatforms = getAppConfig().integrations.platforms;
    const mountForPlatform = (
      platform: string,
      path: string,
      handler: EventHandler,
    ) => {
      if (allowedPlatforms && !allowedPlatforms.includes(platform)) return;
      h3.use(path, handler);
    };

    async function enqueueSystemNotice(
      event: any,
      incoming: IncomingMessage,
      text: string,
      opts?: { dedupeKey?: string; dedupeTtlMs?: number },
    ): Promise<void> {
      if (!text.trim()) return;
      const taskId = `notice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const dedupeTtlMs = Math.max(
        1,
        opts?.dedupeTtlMs ?? SYSTEM_NOTICE_DEDUPE_TTL_MS,
      );
      const noticeThreadId = `system-notice:${taskId}`;
      const payload: IntegrationSystemNoticeTaskPayload = {
        kind: "system-notice",
        incoming,
        text,
        ...(opts?.dedupeKey ? { dedupeKey: opts.dedupeKey } : {}),
        ...(opts?.dedupeTtlMs ? { dedupeTtlMs: opts.dedupeTtlMs } : {}),
      };
      try {
        await insertPendingTask({
          id: taskId,
          platform: incoming.platform,
          externalThreadId: noticeThreadId,
          payload: JSON.stringify(payload),
          ownerEmail: `integration@${incoming.platform}`,
          externalEventKey: opts?.dedupeKey
            ? systemNoticeEventKey(opts.dedupeKey, dedupeTtlMs)
            : undefined,
          dispatchScope: integrationDispatchScopeValue({
            platform: incoming.platform,
            externalThreadId: noticeThreadId,
            platformContext: incoming.platformContext,
          }),
        });
      } catch (err) {
        if (isDuplicateEventError(err)) return;
        throw err;
      }

      await dispatchPendingIntegrationTask({
        taskId,
        task: {
          platform: incoming.platform,
          externalThreadId: noticeThreadId,
          platformContext: incoming.platformContext,
        },
        event,
        baseUrl: getBaseUrl(event),
      });
    }

    async function getIntegrationOrgContext(
      event: Parameters<typeof getOrgContext>[0],
    ) {
      try {
        const context = await getOrgContext(event);
        if (hasForbiddenOrgScope(event)) throw new ForbiddenError();
        if (hasOrgScopeResolutionUnavailable(event)) {
          throw (
            getOrgScopeResolutionError(event) ??
            new SessionResolutionUnavailableError()
          );
        }
        return context;
      } catch (cause) {
        throw sessionResolutionFailure(cause);
      }
    }

    // A null orgId from getIntegrationOrgContext is verified Personal scope.
    // Resolving it again by email can fail where that lookup did not.
    function verifiedRequestScope(
      orgId: string | null | undefined,
    ): IntegrationRequestScope {
      return orgId ? { orgId } : { orgId: null, orgScope: "personal" };
    }

    async function requireSessionContext(
      event: any,
    ): Promise<({ ownerEmail: string } & IntegrationRequestScope) | null> {
      const session = await getSession(event);
      if (!session?.email) {
        setResponseStatus(event, 401);
        return null;
      }
      const orgCtx = await getIntegrationOrgContext(event);
      return {
        ownerEmail: session.email,
        ...verifiedRequestScope(orgCtx.orgId),
      };
    }

    function toCredentialContext(
      ctx: { ownerEmail: string } & IntegrationRequestScope,
      opts?: { isIntegrationCaller?: boolean },
    ): IntegrationCredentialContext {
      return {
        userEmail: ctx.ownerEmail,
        ...integrationRequestContext(ctx),
        ...(opts?.isIntegrationCaller ? { isIntegrationCaller: true } : {}),
      };
    }

    async function credentialContextForIntegrationConfig(
      config: Awaited<ReturnType<typeof getIntegrationConfig>>,
    ): Promise<IntegrationCredentialContext | null> {
      const ownerEmail =
        typeof config?.owner === "string" ? config.owner.trim() : "";
      if (!ownerEmail) return null;
      const storedOrgId = storedIntegrationOwnerOrgId(config);
      return {
        userEmail: ownerEmail,
        ...integrationRequestContext(
          storedOrgId === undefined
            ? await resolveIntegrationRequestScope({
                ownerEmail,
                principalType: "user",
              })
            : verifiedRequestScope(storedOrgId),
        ),
        isIntegrationCaller: true,
      };
    }

    async function withCredentialContext<T>(
      context: IntegrationCredentialContext | null,
      fn: () => Promise<T>,
    ): Promise<T> {
      if (!context) return fn();
      return runWithRequestContext(context, fn);
    }

    async function requireRemoteDevice(event: any) {
      // Some managed proxies omit Authorization before a serverless function
      // sees the request. Keep the device secret in a dedicated TLS-only
      // header as a transport fallback; the value is still hashed and looked
      // up by authenticateRemoteDeviceToken, never persisted raw.
      const candidates = [
        getRequestHeader(event, "x-agent-native-device-token")?.trim() || null,
        extractBearerToken(getRequestHeader(event, "authorization")),
      ].filter(
        (token, index, all): token is string =>
          Boolean(token) && all.indexOf(token) === index,
      );
      for (const token of candidates) {
        const device = await authenticateRemoteDeviceToken(token);
        if (device) return device;
      }
      setResponseStatus(event, 401);
      return null;
    }

    async function checkOrgAdmin(
      event: any,
    ): Promise<{ ok: true } | { ok: false; error: string }> {
      const session = await getSession(event);
      if (!session?.email) {
        setResponseStatus(event, 401);
        return { ok: false, error: "unauthorized" };
      }
      const ctx = await getIntegrationOrgContext(event);
      if (!ctx.orgId) {
        if (canManageDeploymentWithoutOrg(session.email)) return { ok: true };
      } else if (ctx.role === "owner" || ctx.role === "admin") {
        return { ok: true };
      }
      setResponseStatus(event, 403);
      return {
        ok: false,
        error:
          "Only organization owners and admins can mutate integration config",
      };
    }

    h3.use(
      `${P}/status`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const baseUrl = getBaseUrl(event);
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const credentialContext = toCredentialContext(ctx);
        const statuses: IntegrationStatus[] = [];
        for (const adapter of adapters) {
          const status = await withCredentialContext(credentialContext, () =>
            adapter.getStatus(baseUrl),
          );
          const config = await getIntegrationConfig(adapter.platform);
          status.enabled = !!config?.configData?.enabled;
          status.webhookUrl = `${baseUrl}${P}/${adapter.platform}/webhook`;
          if (!status.requiredEnvKeys) {
            try {
              status.requiredEnvKeys = adapter.getRequiredEnvKeys();
            } catch {
              status.requiredEnvKeys = [];
            }
          }
          statuses.push(status);
        }
        return statuses;
      }),
    );

    h3.use(
      `${P}/task-queue/status`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const scope = await requireSessionContext(event);
        if (!scope) return { error: "unauthorized" };
        try {
          return await getTaskQueueStats(scope);
        } catch (err: any) {
          setResponseStatus(event, 500);
          return { error: err?.message ?? String(err) };
        }
      }),
    );

    h3.use(
      `${P}/remote/register`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const privilegedRefusal = privilegedRequestRefusal(
          event,
          ctx.ownerEmail,
        );
        if (privilegedRefusal) return privilegedRefusal;
        const body = (await readBody(event)) as {
          label?: unknown;
          platform?: unknown;
          appVersion?: unknown;
          version?: unknown;
          hostName?: unknown;
          hostname?: unknown;
          metadata?: unknown;
          executionCapabilities?: unknown;
        };
        const label =
          typeof body.label === "string" && body.label.trim()
            ? body.label.trim().slice(0, 200)
            : "Remote device";
        const metadata = readObject(body.metadata);
        const hasExecutionCapabilities = Object.prototype.hasOwnProperty.call(
          body,
          "executionCapabilities",
        );
        const { device, token } = await createRemoteDevice({
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
          label,
          platform: readString(body.platform),
          appVersion: readString(body.appVersion) ?? readString(body.version),
          hostName: readString(body.hostName) ?? readString(body.hostname),
          metadata:
            metadata || hasExecutionCapabilities
              ? {
                  ...(metadata ?? {}),
                  ...(hasExecutionCapabilities
                    ? {
                        executionCapabilities: readRemoteExecutionCapabilities(
                          body.executionCapabilities,
                        ),
                      }
                    : {}),
                }
              : null,
        });
        return { device: toPublicRemoteDevice(device), token };
      }),
    );

    h3.use(
      `${P}/remote/hosts`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const devices = await listRemoteDevicesForOwner({
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
          limit: 50,
        });
        const hosts = devices.map(remoteDeviceToHost);
        const parts = mountedPathParts(event, "remote/hosts");
        if (parts[0]) {
          const host = hosts.find((candidate) => candidate.id === parts[0]);
          if (!host) {
            setResponseStatus(event, 404);
            return { error: "host not found" };
          }
          return { host, device: host.device };
        }
        return { hosts, devices: hosts };
      }),
    );

    h3.use(
      `${P}/remote/devices`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        if (method !== "GET" && method !== "DELETE" && method !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        if (method !== "GET") {
          const privilegedRefusal = privilegedRequestRefusal(
            event,
            ctx.ownerEmail,
          );
          if (privilegedRefusal) return privilegedRefusal;
        }
        const parts = mountedPathParts(event, "remote/devices");

        if (method === "GET") {
          if (!parts[0]) {
            const devices = await listRemoteDevicesForOwner({
              ownerEmail: ctx.ownerEmail,
              orgId: ctx.orgId,
              limit: 100,
            });
            return {
              devices: devices.map(toPublicRemoteDevice),
              hosts: devices.map(remoteDeviceToHost),
            };
          }
          const device = await getRemoteDeviceForOwner({
            id: parts[0],
            ownerEmail: ctx.ownerEmail,
            orgId: ctx.orgId,
          });
          if (!device) {
            setResponseStatus(event, 404);
            return { error: "device not found" };
          }
          return {
            device: toPublicRemoteDevice(device),
            host: remoteDeviceToHost(device),
          };
        }

        const id = parts[0];
        const action = parts[1];
        if (!id || (method === "POST" && action !== "revoke")) {
          setResponseStatus(event, 404);
          return { error: "not found" };
        }
        const device = await revokeRemoteDeviceForOwner({
          id,
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
        });
        if (!device) {
          setResponseStatus(event, 404);
          return { error: "device not found" };
        }
        return { ok: true, device: toPublicRemoteDevice(device) };
      }),
    );

    h3.use(
      `${P}/remote/unregister`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST" && getMethod(event) !== "DELETE") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const device = await requireRemoteDevice(event);
        if (!device) return { error: "unauthorized" };
        await unregisterRemoteDevice(device.id);
        return { ok: true, deviceId: device.id };
      }),
    );

    h3.use(
      `${P}/remote/heartbeat`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const device = await requireRemoteDevice(event);
        if (!device) return { error: "unauthorized" };
        const body = (await readBody(event)) as Record<string, unknown>;
        const updated = await updateRemoteDeviceDetails({
          id: device.id,
          label: readString(body.label),
          platform: readString(body.platform),
          appVersion: readString(body.appVersion) ?? readString(body.version),
          hostName: readString(body.hostName) ?? readString(body.hostname),
          metadata: readObject(body.metadata),
        });
        return {
          ok: true,
          device: updated ? toPublicRemoteDevice(updated) : null,
        };
      }),
    );

    h3.use(
      `${P}/remote/push/register`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const privilegedRefusal = privilegedRequestRefusal(
          event,
          ctx.ownerEmail,
        );
        if (privilegedRefusal) return privilegedRefusal;
        const body = (await readBody(event)) as Record<string, unknown>;
        const token = readString(body.token);
        if (!token) {
          setResponseStatus(event, 400);
          return { error: "token required" };
        }
        const registration = await upsertRemotePushRegistration({
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
          provider: readString(body.provider) ?? "unknown",
          token,
          platform: readString(body.platform),
          clientDeviceId:
            readString(body.clientDeviceId) ?? readString(body.deviceId),
          label: readString(body.label),
        });
        return {
          registration: toPublicRemotePushRegistration(registration),
        };
      }),
    );

    h3.use(
      `${P}/remote/push/registrations`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const registrations = await listRemotePushRegistrationsForOwner({
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
          includeInactive: getQuery(event).includeInactive === "true",
          limit: 100,
        });
        return {
          registrations: registrations.map(toPublicRemotePushRegistration),
        };
      }),
    );

    h3.use(
      `${P}/remote/push/unregister`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        if (method !== "POST" && method !== "DELETE") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const privilegedRefusal = privilegedRequestRefusal(
          event,
          ctx.ownerEmail,
        );
        if (privilegedRefusal) return privilegedRefusal;
        const body = (await readBody(event)) as Record<string, unknown>;
        const removed = await unregisterRemotePushRegistrationForOwner({
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
          id: readString(body.id) ?? readString(body.registrationId),
          token: readString(body.token),
        });
        if (!removed) {
          setResponseStatus(event, 404);
          return { error: "registration not found" };
        }
        return { ok: true };
      }),
    );

    h3.use(
      `${P}/remote/push/notifications`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const query = getQuery(event);
        const status =
          query.status === "delivered" ||
          query.status === "failed" ||
          query.status === "pending"
            ? query.status
            : undefined;
        const notifications = await listRemotePushNotificationsForOwner({
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
          status,
          limit: Number(query.limit ?? 50) || 50,
        });
        return { notifications };
      }),
    );

    h3.use(
      `${P}/remote/runs`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const parts = mountedPathParts(event, "remote/runs");
        const commands = await listRemoteCommandsForOwner({
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
          limit: 100,
        });

        if (parts.length === 0) {
          return {
            runs: commands.map(remoteCommandToRunSummary).filter(Boolean),
          };
        }

        const runId = decodeURIComponent(parts[0] ?? "");
        const match = commands.find((command) => {
          const run = remoteCommandToRunSummary(command);
          return (
            command.id === runId || run?.id === runId || run?.runId === runId
          );
        });
        if (!match) {
          setResponseStatus(event, 404);
          return { error: "run not found" };
        }
        const run = remoteCommandToRunSummary(match);

        if (parts[1] === "transcript") {
          const remoteRunId =
            readString(run?.runId) ??
            readString(run?.id) ??
            readString(match.id);
          const events = remoteRunId
            ? await listRemoteRunEvents({
                deviceId: match.deviceId,
                remoteRunId,
                limit: 1000,
              })
            : [];
          return {
            run,
            events: events.map((event) => event.event),
          };
        }

        if (parts.length === 1) return { run };
        setResponseStatus(event, 404);
        return { error: "not found" };
      }),
    );

    h3.use(
      `${P}/remote/computer/approvals`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        if (method !== "GET" && method !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        if (method !== "GET") {
          const privilegedRefusal = privilegedRequestRefusal(
            event,
            ctx.ownerEmail,
          );
          if (privilegedRefusal) return privilegedRefusal;
        }
        const parts = mountedPathParts(event, "remote/computer/approvals");
        if (method === "GET") {
          if (parts.length > 0) {
            setResponseStatus(event, 404);
            return { error: "not found" };
          }
          const query = getQuery(event);
          const status = readComputerApprovalStatus(query.status);
          return {
            approvals: await listComputerApprovalsForOwner({
              ownerEmail: ctx.ownerEmail,
              orgId: ctx.orgId,
              deviceId: readString(query.deviceId),
              taskId: readString(query.taskId),
              runId: readString(query.runId),
              status,
              limit: Number(query.limit ?? 100) || 100,
            }),
          };
        }
        const body = (await readBody(event)) as Record<string, unknown>;
        if (parts[0] && parts[1] === "decision" && parts.length === 2) {
          const decision =
            body.decision === "approved" || body.decision === "denied"
              ? body.decision
              : null;
          const actionHash = readString(body.actionHash);
          if (!decision || !actionHash) {
            setResponseStatus(event, 400);
            return { error: "decision and actionHash required" };
          }
          const approval = await decideComputerApproval({
            id: decodeURIComponent(parts[0]),
            ownerEmail: ctx.ownerEmail,
            orgId: ctx.orgId,
            actionHash,
            decision,
            decidedBy: ctx.ownerEmail,
            result: readObject(body.result),
          });
          if (!approval) {
            setResponseStatus(event, 404);
            return { error: "approval not found or no longer pending" };
          }
          return { approval };
        }
        if (parts.length > 0) {
          setResponseStatus(event, 404);
          return { error: "not found" };
        }
        const deviceId = readString(body.deviceId);
        if (!deviceId || !body.envelope) {
          setResponseStatus(event, 400);
          return { error: "deviceId and envelope required" };
        }
        try {
          const approval = await createComputerApprovalRequest({
            ownerEmail: ctx.ownerEmail,
            orgId: ctx.orgId,
            deviceId,
            envelope: body.envelope as ComputerCommandEnvelope,
          });
          return { approval };
        } catch (error) {
          return computerSupervisionRouteError(event, error);
        }
      }),
    );

    h3.use(
      `${P}/remote/computer/commands`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const privilegedRefusal = privilegedRequestRefusal(
          event,
          ctx.ownerEmail,
        );
        if (privilegedRefusal) return privilegedRefusal;
        const body = (await readBody(event)) as Record<string, unknown>;
        const deviceId = readString(body.deviceId);
        if (!deviceId || !body.envelope) {
          setResponseStatus(event, 400);
          return { error: "deviceId and envelope required" };
        }
        try {
          const command = await enqueueComputerCommand({
            deviceId,
            ownerEmail: ctx.ownerEmail,
            orgId: ctx.orgId,
            envelope: body.envelope as ComputerCommandEnvelope,
            platform: readString(body.platform),
          });
          return { command };
        } catch (error) {
          return computerSupervisionRouteError(event, error);
        }
      }),
    );

    h3.use(
      `${P}/remote/enqueue`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const privilegedRefusal = privilegedRequestRefusal(
          event,
          ctx.ownerEmail,
        );
        if (privilegedRefusal) return privilegedRefusal;
        const body = (await readBody(event)) as {
          deviceId?: unknown;
          kind?: unknown;
          params?: unknown;
          platform?: unknown;
          externalThreadId?: unknown;
          operation?: unknown;
          payload?: unknown;
          command?: unknown;
          source?: unknown;
        };
        const highLevel = enqueueBodyToRemoteCodeCommand(body);
        if (highLevel) {
          return enqueueRemoteCommand({
            kind: "code-agent",
            ownerEmail: ctx.ownerEmail,
            orgId: ctx.orgId ?? undefined,
            command: highLevel,
            source: body.source ?? {
              platform:
                typeof body.platform === "string" ? body.platform : "mobile",
              externalThreadId:
                typeof body.externalThreadId === "string"
                  ? body.externalThreadId
                  : "mobile",
            },
          });
        }
        if (typeof body.deviceId !== "string" || !body.deviceId.trim()) {
          setResponseStatus(event, 400);
          return { error: "deviceId required" };
        }
        if (!isRemoteCommandKind(body.kind)) {
          setResponseStatus(event, 400);
          return { error: "invalid command kind" };
        }
        const device = await getRemoteDeviceForOwner({
          id: body.deviceId,
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
        });
        if (!device) {
          setResponseStatus(event, 404);
          return { error: "device not found" };
        }
        if (device.status !== "active") {
          setResponseStatus(event, 410);
          return { error: "device revoked" };
        }
        const command = await enqueueRemoteCommandRow({
          deviceId: device.id,
          ownerEmail: ctx.ownerEmail,
          orgId: ctx.orgId,
          kind: body.kind,
          params: body.params ?? {},
          platform: typeof body.platform === "string" ? body.platform : null,
          externalThreadId:
            typeof body.externalThreadId === "string"
              ? body.externalThreadId
              : null,
        });
        return { command };
      }),
    );

    h3.use(
      `${P}/remote/poll`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        if (method !== "POST" && method !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const device = await requireRemoteDevice(event);
        if (!device) return { error: "unauthorized" };
        const query = getQuery(event);
        const body =
          method === "POST"
            ? ((await readBody(event)) as {
                waitMs?: unknown;
                computerCapabilities?: unknown;
                browserSession?: unknown;
                executionCapabilities?: unknown;
              })
            : {};
        let pollingDevice = device;
        if (
          method === "POST" &&
          (Object.prototype.hasOwnProperty.call(body, "computerCapabilities") ||
            Object.prototype.hasOwnProperty.call(body, "browserSession") ||
            Object.prototype.hasOwnProperty.call(body, "executionCapabilities"))
        ) {
          const updated = await updateRemoteDeviceDetails({
            id: device.id,
            metadata: {
              ...(device.metadata ?? {}),
              ...(Object.prototype.hasOwnProperty.call(
                body,
                "computerCapabilities",
              )
                ? {
                    computerCapabilities: readComputerCapabilities(
                      body.computerCapabilities,
                    ),
                  }
                : {}),
              ...(Object.prototype.hasOwnProperty.call(
                body,
                "executionCapabilities",
              )
                ? {
                    executionCapabilities: readRemoteExecutionCapabilities(
                      body.executionCapabilities,
                    ),
                  }
                : {}),
              ...(Object.prototype.hasOwnProperty.call(body, "browserSession")
                ? { browserSession: readBrowserSession(body.browserSession) }
                : {}),
            },
          });
          if (updated) pollingDevice = updated;
        }
        const requestedWait =
          Number(body.waitMs ?? query.waitMs ?? query.wait_ms ?? 25_000) || 0;
        const waitMs = Math.max(0, Math.min(25_000, requestedWait));
        const deadline = Date.now() + waitMs;

        while (true) {
          const operationClasses =
            advertisedComputerOperationClasses(pollingDevice);
          const computerCommand =
            operationClasses.length > 0
              ? await claimNextComputerCommand({
                  deviceId: pollingDevice.id,
                  ownerEmail: pollingDevice.ownerEmail,
                  orgId: pollingDevice.orgId,
                  operationClasses,
                })
              : null;
          const command =
            computerCommand ?? (await claimNextRemoteCommand(pollingDevice.id));
          if (command) return { command };
          const remaining = deadline - Date.now();
          if (remaining <= 0) return { command: null };
          await sleep(Math.min(1000, remaining));
        }
      }),
    );

    h3.use(
      `${P}/remote/result`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const device = await requireRemoteDevice(event);
        if (!device) return { error: "unauthorized" };
        const body = (await readBody(event)) as {
          commandId?: unknown;
          status?: unknown;
          result?: unknown;
          errorMessage?: unknown;
        };
        if (typeof body.commandId !== "string" || !body.commandId.trim()) {
          setResponseStatus(event, 400);
          return { error: "commandId required" };
        }
        if (
          body.status !== "running" &&
          body.status !== "completed" &&
          body.status !== "failed"
        ) {
          setResponseStatus(event, 400);
          return { error: "invalid command status" };
        }
        const command = await updateRemoteCommandResult({
          deviceId: device.id,
          commandId: body.commandId,
          status: body.status,
          result: body.result,
          errorMessage:
            typeof body.errorMessage === "string" ? body.errorMessage : null,
        });
        if (!command) {
          setResponseStatus(event, 404);
          return { error: "command not found" };
        }
        if (command.status === "completed" || command.status === "failed") {
          await queueRemotePushNotifications({
            ownerEmail: device.ownerEmail,
            orgId: device.orgId,
            payload: remoteCommandPushPayload(command),
          }).catch((err) => {
            console.error("[integrations] remote push queue failed:", err);
          });
        }
        return { command };
      }),
    );

    h3.use(
      `${P}/remote/run-events`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const device = await requireRemoteDevice(event);
        if (!device) return { error: "unauthorized" };
        const body = (await readBody(event)) as {
          remoteRunId?: unknown;
          runId?: unknown;
          events?: unknown;
        };
        const remoteRunId =
          typeof body.remoteRunId === "string" && body.remoteRunId.trim()
            ? body.remoteRunId.trim()
            : typeof body.runId === "string" && body.runId.trim()
              ? body.runId.trim()
              : "";
        if (!remoteRunId) {
          setResponseStatus(event, 400);
          return { error: "remoteRunId required" };
        }
        if (!Array.isArray(body.events)) {
          setResponseStatus(event, 400);
          return { error: "events required" };
        }
        const events = body.events
          .slice(0, 1000)
          .map((entry, index) => {
            const value = entry as { seq?: unknown; event?: unknown };
            const rawEvent =
              value && typeof value === "object" && "event" in value
                ? value.event
                : entry;
            return {
              seq:
                value && typeof value === "object" && "seq" in value
                  ? Number(value.seq)
                  : index,
              event: rawEvent ?? null,
            };
          })
          .filter((entry) => Number.isInteger(entry.seq) && entry.seq >= 0);
        if (events.length !== body.events.length) {
          setResponseStatus(event, 400);
          return { error: "invalid event sequence" };
        }
        const result = await insertRemoteRunEvents({
          deviceId: device.id,
          remoteRunId,
          events,
        });
        return { ok: true, ...result };
      }),
    );

    h3.use(
      `${P}/retry-stuck-tasks`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const body = (await readBody(event)) as {
          taskId?: string;
          [AGENT_BACKGROUND_PROCESSOR_FIELD]?: string;
        };
        if (body?.taskId !== INTEGRATION_RETRY_SWEEP_TOKEN_SUBJECT) {
          setResponseStatus(event, 400);
          return { error: "invalid sweep subject" };
        }
        if (!process.env.A2A_SECRET) {
          setResponseStatus(event, 503);
          return { error: "durable integration recovery is not configured" };
        }
        const token = extractBearerToken(
          getRequestHeader(event, "authorization"),
        );
        if (
          !token ||
          !verifyInternalToken(INTEGRATION_RETRY_SWEEP_TOKEN_SUBJECT, token)
        ) {
          setResponseStatus(event, 401);
          return { error: "Invalid or expired internal token" };
        }
        // Scheduled recovery functions call this route with a rebuilt request
        // that carries no Host header, so the request cannot say where this
        // deployment answers and its host fell back to localhost. Resolve the
        // deployment's own URL the way webhook ingress does.
        const webhookBaseUrl = resolveSelfDispatchBaseUrl(event);
        const [pendingTasks, campaigns, a2aContinuations] = await Promise.all([
          retryStuckPendingTasks({
            webhookBaseUrl,
            limit: 20,
          }).catch((error) => {
            console.error(
              "[integrations] Pending-task recovery failed:",
              error,
            );
            return { error: "pending-task-recovery-failed" };
          }),
          recoverDueIntegrationCampaigns({
            event,
            webhookBaseUrl,
            limit: 20,
          }).catch((error) => {
            console.error("[integrations] Campaign recovery failed:", error);
            return { error: "campaign-recovery-failed" };
          }),
          recoverDueA2AContinuations({
            webhookBaseUrl,
            limit: 10,
          }).catch((error) => {
            console.error("[integrations] A2A recovery failed:", error);
            return { error: "a2a-recovery-failed" };
          }),
        ]);
        return {
          ok: true,
          pendingTasks,
          campaigns,
          a2aContinuations,
        };
      }),
    );

    h3.use(
      `${P}/process-task`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }

        const body = (await readBody(event)) as {
          taskId?: string;
          [AGENT_BACKGROUND_PROCESSOR_FIELD]?: string;
          [INTEGRATION_CAMPAIGN_PROCESSOR_FIELD]?: boolean;
        };
        const taskId = body?.taskId;
        if (!taskId) {
          setResponseStatus(event, 400);
          return { error: "taskId required" };
        }

        // Auth: HMAC token bound to the task id.
        //
        // In production we MUST require A2A_SECRET — a publicly-callable
        // process-task endpoint lets attackers re-trigger any queued task
        // by guessing or sniffing its id (C3 in the webhook security audit).
        // The atomic SQL claim only prevents *double*-processing, not the
        // first attacker-driven processing.
        if (!process.env.A2A_SECRET) {
          if (!isTrustedLocalRequest(event)) {
            setResponseStatus(event, 503);
            return {
              error:
                "A2A_SECRET not configured — internal token signing is required to process integration tasks outside local development.",
            };
          }
        } else {
          const tok = extractBearerToken(
            getRequestHeader(event, "authorization"),
          );
          if (!tok || !verifyInternalToken(taskId, tok)) {
            setResponseStatus(event, 401);
            return { error: "Invalid or expired internal token" };
          }
        }

        const dispatchOutcome =
          body[AGENT_BACKGROUND_PROCESSOR_FIELD] ===
          AGENT_BACKGROUND_PROCESSOR_INTEGRATION
            ? "background-acknowledged"
            : "portable-unconfirmed";
        const campaignContinuation =
          body[INTEGRATION_CAMPAIGN_PROCESSOR_FIELD] === true;
        const task = campaignContinuation
          ? await getPendingTask(taskId)
          : await claimPendingTask(taskId, { dispatchOutcome });
        if (!task) {
          setResponseStatus(event, 200);
          return { ok: true, skipped: "already-claimed-or-missing" };
        }
        if (campaignContinuation && task.status !== "processing") {
          setResponseStatus(event, 200);
          return { ok: true, skipped: "campaign-task-not-processing" };
        }
        // Continuations read the task directly instead of claiming it, so the
        // claim's age bound does not reach them.
        if (
          campaignContinuation &&
          task.createdAt < Date.now() - MAX_RECOVERABLE_PENDING_TASK_AGE_MS
        ) {
          setResponseStatus(event, 200);
          return { ok: true, skipped: "campaign-task-expired" };
        }
        let taskPayload:
          | IntegrationSystemNoticeTaskPayload
          | IntegrationResponseDeliveryTaskPayload
          | AutomationWebhookTaskPayload
          | {
              kind?: undefined;
              principalType?: "user" | "service";
              orgScope?: "personal";
            };
        try {
          taskPayload = JSON.parse(task.payload) as typeof taskPayload;
        } catch {
          await markTaskFailed(task.id, "Invalid integration task payload");
          setResponseStatus(event, 400);
          return { error: "Invalid integration task payload" };
        }
        const durableCampaignEnabled =
          isIntegrationDurableDispatchEnabledForTask({
            platform: task.platform,
            externalThreadId: task.externalThreadId,
            platformContext: task.dispatchScope
              ? { channelId: task.dispatchScope }
              : undefined,
          });
        const a2aOutcome = campaignContinuation
          ? await getA2AContinuationTaskOutcome(task.id)
          : null;
        const confirmedDeliveryReceipt =
          taskPayload.kind === "response-delivery" &&
          taskPayload.deliveryReceipt?.status === "delivered";
        const confirmedDeliveryProof =
          confirmedDeliveryReceipt || a2aOutcome === "terminal-delivered";
        if (
          campaignContinuation &&
          !durableCampaignEnabled &&
          !confirmedDeliveryProof
        ) {
          if (
            !isIntegrationDurableDispatchExplicitlyDisabledForTask({
              platform: task.platform,
              externalThreadId: task.externalThreadId,
              platformContext: task.dispatchScope
                ? { channelId: task.dispatchScope }
                : undefined,
            })
          ) {
            setResponseStatus(event, 202);
            return { ok: true, paused: "durable-runtime-unavailable" };
          }
          await failDisabledIntegrationCampaignTask(task.id);
          const nextTask = await getNextPendingTaskForThread(
            task.platform,
            task.externalThreadId,
          );
          if (nextTask) {
            await dispatchPendingIntegrationTask({
              taskId: nextTask.id,
              task: {
                platform: task.platform,
                externalThreadId: task.externalThreadId,
                platformContext: nextTask.dispatchScope
                  ? { channelId: nextTask.dispatchScope }
                  : undefined,
              },
              event,
              baseUrl: getBaseUrl(event),
            });
          }
          setResponseStatus(event, 200);
          return { ok: true, failed: "campaign-disabled" };
        }

        let deliveryRetryTransitionStarted = false;
        let deliveryRetryRecovery:
          | { payload: string; errorMessage: string }
          | undefined;
        let confirmedDeliveryRetryPayload: string | undefined;
        let campaignDeliveryLease:
          | {
              campaignId: string;
              runId: string;
              leaseToken: string;
              campaignStatus: "completed" | "failed" | "waiting-a2a";
            }
          | undefined;
        try {
          if (task.platform === AUTOMATION_WEBHOOK_PLATFORM) {
            if (
              taskPayload.kind !== "automation-webhook" ||
              campaignContinuation
            ) {
              await markTaskFailed(taskId, "Invalid automation webhook task");
              setResponseStatus(event, 400);
              return { error: "Invalid automation webhook task" };
            }
            const webhookResult = await runWithRequestContext(
              {
                userEmail: task.ownerEmail,
                ...(task.orgId ? { orgId: task.orgId } : {}),
                isIntegrationCaller: true,
              },
              () =>
                dispatchAutomationWebhookTask(
                  taskPayload as AutomationWebhookTaskPayload,
                ),
            );
            if (webhookResult === "retry") {
              await markTaskRetryable(
                taskId,
                "Automation is already running.",
                { resetAttempts: true },
              );
              setResponseStatus(event, 202);
              return { ok: true, taskId, retrying: "automation-active" };
            }
            await markTaskCompleted(taskId);
            const nextTask = await getNextPendingTaskForThread(
              task.platform,
              task.externalThreadId,
            );
            if (nextTask) {
              await dispatchPendingIntegrationTask({
                taskId: nextTask.id,
                task: {
                  platform: task.platform,
                  externalThreadId: task.externalThreadId,
                },
                event,
                baseUrl: getBaseUrl(event),
              });
            }
            setResponseStatus(event, 200);
            return { ok: true, taskId };
          }
          const registeredAdapter = adapterMap.get(task.platform);
          if (!registeredAdapter) {
            await markTaskFailed(taskId, `Unknown platform: ${task.platform}`);
            setResponseStatus(event, 404);
            return { error: "Unknown platform" };
          }
          const adapter = withBotReplyCredentials(
            registeredAdapter,
            task.platform,
          );
          const principalType =
            taskPayload.kind === "system-notice"
              ? "service"
              : "principalType" in taskPayload
                ? (taskPayload.principalType ?? "user")
                : "user";
          const orgScope =
            ("orgScope" in taskPayload ? taskPayload.orgScope : undefined) ??
            (task.orgId === null && principalType === "user"
              ? "personal"
              : undefined);
          const requestScope = await resolveIntegrationRequestScope({
            ownerEmail: task.ownerEmail,
            orgId: task.orgId,
            orgScope,
            principalType,
          });
          const processingResult = await runWithRequestContext(
            {
              userEmail: task.ownerEmail,
              ...integrationRequestContext(requestScope),
              isIntegrationCaller: true,
            },
            async () => {
              if (
                !campaignContinuation &&
                taskPayload.kind === "system-notice"
              ) {
                if (!adapter.sendSystemNotice) {
                  throw new Error(
                    `Platform ${task.platform} cannot deliver system notices`,
                  );
                }
                const config = await getIntegrationConfig(task.platform);
                const credentialContext =
                  await credentialContextForIntegrationConfig(config);
                await withCredentialContext(credentialContext, () =>
                  adapter.sendSystemNotice!(
                    taskPayload.incoming,
                    taskPayload.text,
                    {
                      ...(taskPayload.dedupeKey
                        ? { dedupeKey: taskPayload.dedupeKey }
                        : {}),
                      ...(taskPayload.dedupeTtlMs
                        ? { dedupeTtlMs: taskPayload.dedupeTtlMs }
                        : {}),
                    },
                  ),
                );
                return;
              }
              if (taskPayload.kind === "response-delivery") {
                if (
                  campaignContinuation &&
                  taskPayload.awaitingA2ACompletion &&
                  a2aOutcome === "terminal-delivered"
                ) {
                  const completed =
                    await completeIntegrationCampaignTaskAfterA2A(task.id);
                  return completed
                    ? ("completed" as const)
                    : ("campaign-active" as const);
                }
                let receipt: void | PlatformDeliveryReceipt =
                  taskPayload.deliveryReceipt;
                let deliveryLease:
                  | { campaignId: string; runId: string; leaseToken: string }
                  | undefined;
                if (campaignContinuation && !receipt) {
                  const runId = `integration-delivery-${crypto.randomUUID()}`;
                  const leaseToken = crypto.randomUUID();
                  const deliveryClaim =
                    await claimIntegrationCampaignDeliveryForTask(task.id, {
                      runId,
                      leaseToken,
                      leaseDurationMs: INTEGRATION_DELIVERY_LEASE_MS,
                    });
                  if (!deliveryClaim) return "campaign-active" as const;
                  deliveryLease = {
                    campaignId: deliveryClaim.id,
                    runId,
                    leaseToken,
                  };
                  campaignDeliveryLease = {
                    ...deliveryLease,
                    campaignStatus:
                      taskPayload.campaignTerminalStatus ??
                      (taskPayload.awaitingA2ACompletion
                        ? "waiting-a2a"
                        : "completed"),
                  };
                }
                if (!receipt) {
                  receipt = await adapter.sendResponse(
                    taskPayload.message,
                    taskPayload.incoming,
                    {
                      ...(taskPayload.placeholderRef
                        ? { placeholderRef: taskPayload.placeholderRef }
                        : {}),
                      ...(taskPayload.strictTargetRef
                        ? { strictTargetRef: true }
                        : {}),
                      idempotencyKey: integrationResponseIdempotencyKey(
                        task.id,
                      ),
                      reconcileAfter: task.createdAt,
                    },
                  );
                }
                if (receipt?.status !== "delivered") {
                  throw new Error(
                    `${task.platform} response completed without delivery proof`,
                  );
                }
                const deliveredPayload = taskPayload.deliveryReceipt
                  ? taskPayload
                  : {
                      ...taskPayload,
                      deliveryReceipt: receipt,
                      deliveredAt: new Date().toISOString(),
                    };
                confirmedDeliveryRetryPayload =
                  JSON.stringify(deliveredPayload);
                if (!taskPayload.deliveryReceipt) {
                  deliveryRetryRecovery = {
                    payload: confirmedDeliveryRetryPayload,
                    errorMessage:
                      "Provider delivery was confirmed but its receipt checkpoint failed",
                  };
                  await stageTaskDeliveryPayload(
                    task.id,
                    deliveryRetryRecovery.payload,
                  );
                  deliveryRetryRecovery = undefined;
                }
                await recordIntegrationResponseDelivery(
                  deliveredPayload,
                  receipt,
                );
                const campaignTerminalStatus =
                  taskPayload.campaignTerminalStatus;
                if (campaignTerminalStatus) {
                  const errorMessage =
                    "Integration campaign exhausted its continuation limit";
                  const terminalized = deliveryLease
                    ? campaignTerminalStatus === "failed"
                      ? await failIntegrationCampaign(
                          deliveryLease.campaignId,
                          {
                            runId: deliveryLease.runId,
                            leaseToken: deliveryLease.leaseToken,
                            errorMessage,
                          },
                        )
                      : await completeIntegrationCampaignTask(
                          deliveryLease.campaignId,
                          {
                            integrationTaskId: task.id,
                            runId: deliveryLease.runId,
                            leaseToken: deliveryLease.leaseToken,
                          },
                        )
                    : await terminalizeIntegrationCampaignForTask(task.id, {
                        status: campaignTerminalStatus,
                        ...(campaignTerminalStatus === "failed"
                          ? { errorMessage }
                          : {}),
                      });
                  if (deliveryLease && !terminalized) {
                    return "campaign-active" as const;
                  }
                  return campaignTerminalStatus === "failed"
                    ? ("campaign-failed" as const)
                    : ("completed" as const);
                }
                if (taskPayload.awaitingA2ACompletion) {
                  if (deliveryLease) {
                    const waiting = await waitForA2AIntegrationCampaign(
                      deliveryLease.campaignId,
                      {
                        runId: deliveryLease.runId,
                        leaseToken: deliveryLease.leaseToken,
                        nextRunAt: Date.now() + 15_000,
                      },
                    );
                    if (!waiting) return "campaign-active" as const;
                  }
                  if (
                    a2aOutcome === "terminal-without-delivery" &&
                    (await reconcileTerminalA2AParentIfDisabled(task.id))
                  ) {
                    return "campaign-failed" as const;
                  }
                  if (a2aOutcome !== "active") {
                    console.warn(
                      `[integrations] Waiting campaign ${task.id} has A2A outcome ${a2aOutcome} without terminal delivery proof`,
                    );
                  }
                  return "campaign-active" as const;
                }
                if (campaignContinuation) {
                  return "campaign-active" as const;
                }
                return;
              }
              const resources = await loadResourcesForPrompt(
                task.ownerEmail,
                true,
                options?.appId,
                task.orgId,
              );
              const result = await processIntegrationTask(
                task,
                {
                  adapter: registeredAdapter,
                  systemPrompt: baseSystemPrompt + resources,
                  actions,
                  initialToolNames,
                  model,
                  apiKey: getApiKey(),
                  engine: options?.engine,
                  ownerEmail: task.ownerEmail,
                  appId: options?.appId,
                },
                {
                  enabled: durableCampaignEnabled,
                  continuationInvocation: campaignContinuation,
                },
              );
              if (result?.status === "delivery-pending") {
                deliveryRetryTransitionStarted = true;
                const checkpoint = await checkpointIntegrationDeliveryRetry(
                  task,
                  JSON.stringify(result.payload),
                  result.errorMessage,
                  event,
                  result.campaignLease,
                );
                if (checkpoint === "superseded") {
                  return "campaign-active" as const;
                }
                return "delivery-retry" as const;
              }
              if (
                result?.status === "campaign-pending" ||
                result?.status === "campaign-active"
              ) {
                return "campaign-active" as const;
              }
              if (result?.status === "campaign-failed") {
                return "campaign-failed" as const;
              }
              return "completed" as const;
            },
          );
          if (processingResult === "delivery-retry") {
            setResponseStatus(event, 202);
            return { ok: true, taskId, retrying: "response-delivery" };
          }
          if (processingResult === "campaign-active") {
            setResponseStatus(event, 202);
            return { ok: true, taskId, continuing: true };
          }
          if (processingResult === "campaign-failed") {
            await markTaskFailed(
              taskId,
              (taskPayload.kind === "response-delivery" &&
                taskPayload.failureReason) ||
                "Integration campaign exhausted its continuation limit",
            );
            const nextTask = await getNextPendingTaskForThread(
              task.platform,
              task.externalThreadId,
            );
            if (nextTask) {
              await dispatchPendingIntegrationTask({
                taskId: nextTask.id,
                task: {
                  platform: task.platform,
                  externalThreadId: task.externalThreadId,
                  platformContext: nextTask.dispatchScope
                    ? { channelId: nextTask.dispatchScope }
                    : undefined,
                },
                event,
                baseUrl: getBaseUrl(event),
              });
            }
            setResponseStatus(event, 200);
            return { ok: true, taskId, failed: "campaign-exhausted" };
          }
          await markTaskCompleted(taskId);
          const nextTask = await getNextPendingTaskForThread(
            task.platform,
            task.externalThreadId,
          );
          if (nextTask) {
            await dispatchPendingIntegrationTask({
              taskId: nextTask.id,
              task: {
                platform: task.platform,
                externalThreadId: task.externalThreadId,
                platformContext: nextTask.dispatchScope
                  ? { channelId: nextTask.dispatchScope }
                  : undefined,
              },
              event,
              baseUrl: getBaseUrl(event),
            });
          }
          await processDueA2AContinuations({
            adapters: adapterMap,
            limit: 2,
          }).catch((err) => {
            console.error(
              "[integrations] A2A continuation opportunistic sweep failed:",
              err,
            );
          });
          return { ok: true, taskId };
        } catch (err: any) {
          const errorMessage = err?.message
            ? String(err.message).slice(0, 1000)
            : "processor failed";
          if (deliveryRetryRecovery) {
            try {
              const checkpoint = await checkpointIntegrationDeliveryRetry(
                task,
                deliveryRetryRecovery.payload,
                `${deliveryRetryRecovery.errorMessage}: ${errorMessage}`,
                event,
                campaignDeliveryLease,
              );
              if (checkpoint === "superseded") {
                setResponseStatus(event, 202);
                return { ok: true, taskId, continuing: true };
              }
              setResponseStatus(event, 202);
              return { ok: true, taskId, retrying: "response-delivery" };
            } catch (transitionError) {
              const transitionMessage =
                transitionError instanceof Error
                  ? transitionError.message
                  : String(transitionError);
              await containFailedDeliveryTransition(
                task,
                `Could not safely checkpoint the delivery receipt: ${transitionMessage}`,
                event,
              ).catch((failureTransitionError) => {
                console.error(
                  "[integrations] Failed to contain delivery receipt transition failure:",
                  failureTransitionError,
                );
              });
            }
          } else if (confirmedDeliveryRetryPayload) {
            try {
              const checkpoint = await checkpointIntegrationDeliveryRetry(
                task,
                confirmedDeliveryRetryPayload,
                `Provider delivery was confirmed but history persistence failed: ${errorMessage}`,
                event,
                campaignDeliveryLease,
              );
              if (checkpoint === "superseded") {
                setResponseStatus(event, 202);
                return { ok: true, taskId, continuing: true };
              }
              console.error("[integrations] process-task failure:", err);
              setResponseStatus(event, 202);
              return { ok: true, taskId, retrying: "response-delivery" };
            } catch (transitionError) {
              const transitionMessage =
                transitionError instanceof Error
                  ? transitionError.message
                  : String(transitionError);
              console.error(
                "[integrations] Failed to requeue confirmed delivery history:",
                transitionError,
              );
              await containFailedDeliveryTransition(
                task,
                `Could not safely checkpoint confirmed delivery history: ${transitionMessage}`,
                event,
              ).catch((failureTransitionError) => {
                console.error(
                  "[integrations] Failed to contain confirmed delivery history transition failure:",
                  failureTransitionError,
                );
              });
              console.error("[integrations] process-task failure:", err);
              setResponseStatus(event, 500);
              return { error: "Internal task failed" };
            }
          } else if (deliveryRetryTransitionStarted) {
            await containFailedDeliveryTransition(
              task,
              `Could not safely checkpoint the delivery retry: ${errorMessage}`,
              event,
            ).catch((transitionError) => {
              console.error(
                "[integrations] Failed to contain delivery retry transition failure:",
                transitionError,
              );
            });
          } else if (task.attempts >= MAX_PENDING_TASK_ATTEMPTS) {
            const notice = await queueIntegrationFailureNotice(
              taskId,
              errorMessage,
            ).catch((noticeError) => {
              console.error(
                "[integrations] Failed to queue a failure notice:",
                noticeError,
              );
              return "unavailable" as const;
            });
            if (notice === "queued") {
              await dispatchPendingIntegrationTask({
                taskId,
                task: {
                  platform: task.platform,
                  externalThreadId: task.externalThreadId,
                  ...(task.dispatchScope
                    ? { platformContext: { channelId: task.dispatchScope } }
                    : {}),
                },
                event,
                baseUrl: getBaseUrl(event),
              });
            } else if (notice === "busy") {
              await markTaskRetryable(taskId, errorMessage);
            } else {
              await markTaskFailed(taskId, errorMessage);
            }
          } else {
            await markTaskRetryable(taskId, errorMessage);
          }
          // Log the detail server-side; never return the raw error message
          // to the caller. Raw messages have leaked DB error codes, schema
          // names, and stack hints in the past (L3 in the webhook security
          // audit). Sentry / log providers still see the full error.
          console.error("[integrations] process-task failure:", err);
          setResponseStatus(event, 500);
          return { error: "Internal task failed" };
        }
      }),
    );

    h3.use(
      `${P}/process-a2a-continuation`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }

        const body = (await readBody(event)) as { continuationId?: string };
        const continuationId = body?.continuationId;
        if (!continuationId) {
          setResponseStatus(event, 400);
          return { error: "continuationId required" };
        }

        if (!process.env.A2A_SECRET) {
          if (!isTrustedLocalRequest(event)) {
            setResponseStatus(event, 503);
            return {
              error:
                "A2A_SECRET not configured — internal token signing is required to process A2A continuations outside local development.",
            };
          }
        } else {
          const tok = extractBearerToken(
            getRequestHeader(event, "authorization"),
          );
          if (!tok || !verifyInternalToken(continuationId, tok)) {
            setResponseStatus(event, 401);
            return { error: "Invalid or expired internal token" };
          }
        }

        try {
          await processA2AContinuationById(continuationId, {
            adapters: adapterMap,
          });
        } catch (err: any) {
          const reason =
            err?.message?.slice(0, 500) || "continuation processing failed";
          await recoverA2AContinuationAfterProcessorFailure(continuationId, {
            adapters: adapterMap,
            reason,
          }).catch(() => {
            console.error(
              `[integrations] A2A continuation ${continuationId} recovery scheduling failed`,
            );
          });
          console.error(
            `[integrations] process-a2a-continuation failure for ${continuationId}; durable recovery requested`,
          );
          setResponseStatus(event, 500);
          return { error: "Failed to process A2A continuation" };
        }
        return { ok: true, continuationId };
      }),
    );

    mountForPlatform(
      "slack",
      `${P}/slack/interactions`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const adapter = adapterMap.get("slack");
        if (!adapter) {
          setResponseStatus(event, 404);
          return "ok";
        }
        await adapter.handleVerification(event);
        if (!(await adapter.verifyWebhook(event))) {
          setResponseStatus(event, 401);
          return { error: "Invalid webhook signature" };
        }
        try {
          const raw = stringifyValue(event.context?.__rawBody ?? "");
          const encoded = new URLSearchParams(raw).get("payload");
          const payload = encoded ? JSON.parse(encoded) : null;
          const action = payload?.actions?.[0];
          const actionKind =
            action?.action_id === "agent_native_approve"
              ? "approve"
              : action?.action_id === "agent_native_deny"
                ? "deny"
                : action?.action_id === "agent_native_cancel"
                  ? "cancel"
                  : null;
          if (!actionKind || typeof action?.value !== "string") return "ok";
          const requesterId = payload?.user?.id;
          const teamId = payload?.team?.id ?? payload?.user?.team_id;
          const channelId =
            payload?.channel?.id ?? payload?.container?.channel_id;
          const messageTs = payload?.container?.message_ts;
          if (!requesterId || !teamId || !channelId || !messageTs) {
            return "ok";
          }
          const control = await claimIntegrationControl({
            id: action.value,
            action: actionKind,
            requesterId,
            teamId,
            apiAppId:
              typeof payload?.api_app_id === "string" ? payload.api_app_id : "",
            channelId,
            messageTs,
          });
          if (!control) return "ok";
          if (actionKind === "cancel") {
            if (control.runId) abortRun(control.runId, "slack_cancel");
            return "ok";
          }
          if (actionKind === "deny") return "ok";
          if (!control.approvalKey) return "ok";

          const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          const incoming = {
            ...control.incoming,
            text: "The requester approved the pending action. Continue the task.",
            approvedToolCalls: [control.approvalKey],
            timestamp: Date.now(),
            platformContext: {
              ...control.incoming.platformContext,
              eventId: `control:${control.id}`,
            },
          };
          await insertPendingTask({
            id: taskId,
            platform: incoming.platform,
            externalThreadId: incoming.externalThreadId,
            payload: JSON.stringify({ incoming }),
            ownerEmail: control.ownerEmail,
            orgId: control.orgId,
            externalEventKey: `control:${control.id}`,
            dispatchScope: integrationDispatchScopeValue({
              platform: incoming.platform,
              externalThreadId: incoming.externalThreadId,
              platformContext: incoming.platformContext,
            }),
          });
          await dispatchPendingIntegrationTask({
            taskId,
            task: {
              platform: incoming.platform,
              externalThreadId: incoming.externalThreadId,
              platformContext: incoming.platformContext,
            },
            event,
            baseUrl: getBaseUrl(event),
          });
        } catch (err) {
          console.error("[slack] Interaction handling failed:", err);
        }
        return "ok";
      }),
    );

    h3.use(
      `${P}/installations`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        if (method !== "GET" && method !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const session = await getSession(event);
        if (!session?.email) {
          setResponseStatus(event, 401);
          return { error: "unauthorized" };
        }
        if (method === "POST") {
          const privilegedRefusal = privilegedRequestRefusal(
            event,
            session.email,
          );
          if (privilegedRefusal) return privilegedRefusal;
        }
        const org = await getIntegrationOrgContext(event);
        const actor = {
          userEmail: session.email,
          orgId: org.orgId ?? null,
          isOrgAdmin: org?.role === "owner" || org?.role === "admin",
        };
        if (method === "GET") {
          const query = getQuery(event);
          return {
            installations: await listIntegrationInstallations(
              actor,
              typeof query.platform === "string" ? query.platform : undefined,
            ),
          };
        }
        const body = (await readBody(event)) as {
          id?: unknown;
          action?: unknown;
        };
        const id = typeof body.id === "string" ? body.id : "";
        if (!id) {
          setResponseStatus(event, 400);
          return { error: "installation id required" };
        }
        if (body.action === "disconnect") {
          return {
            installation: await disconnectIntegrationInstallation(id, actor),
          };
        }
        if (body.action === "test") {
          const installation = (
            await listIntegrationInstallations(actor, "slack")
          ).find((item) => item.id === id);
          if (!installation) {
            setResponseStatus(event, 404);
            return { error: "installation not found" };
          }
          const bundle = await resolveIntegrationTokenBundle(
            installation.platform,
            installation.installationKey,
          );
          if (!bundle) {
            const updated = await updateIntegrationInstallation(id, actor, {
              health: "revoked",
              status: "revoked",
              lastError: "token_unavailable",
              healthCheckedAt: Date.now(),
            });
            return { installation: updated };
          }
          const health = await testSlackAuth(bundle.accessToken);
          const updated = await updateIntegrationInstallation(id, actor, {
            health: health.health,
            status: health.health === "revoked" ? "revoked" : "connected",
            lastError: health.error,
            healthCheckedAt: health.checkedAt,
            ...(health.ok ? { lastHealthyAt: health.checkedAt } : {}),
          });
          return { installation: updated };
        }
        setResponseStatus(event, 400);
        return { error: "unsupported installation action" };
      }),
    );

    h3.use(
      `${P}/scopes`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        if (method !== "GET" && method !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const access = { ownerEmail: ctx.ownerEmail, orgId: ctx.orgId };
        if (method === "GET") {
          const query = getQuery(event);
          return {
            scopes: await listIntegrationScopes(access, {
              platform:
                typeof query.platform === "string" ? query.platform : undefined,
              tenantId:
                typeof query.tenantId === "string" ? query.tenantId : undefined,
            }),
          };
        }
        const admin = await checkOrgAdmin(event);
        if (!admin.ok) return { error: admin.error };
        try {
          const body = (await readBody(event)) as Parameters<
            typeof saveIntegrationScope
          >[0];
          return { scope: await saveIntegrationScope(body, access) };
        } catch (err) {
          setResponseStatus(event, 400);
          return {
            error: err instanceof Error ? err.message : "invalid scope",
          };
        }
      }),
    );

    h3.use(
      `${P}/budgets`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        if (method !== "GET" && method !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const access = { ownerEmail: ctx.ownerEmail, orgId: ctx.orgId };
        if (method === "GET") {
          return { budgets: await listIntegrationUsageBudgets(access) };
        }
        const admin = await checkOrgAdmin(event);
        if (!admin.ok) return { error: admin.error };
        try {
          const body = (await readBody(event)) as Parameters<
            typeof saveIntegrationUsageBudget
          >[0];
          return {
            budget: await saveIntegrationUsageBudget(body, access),
          };
        } catch (err) {
          setResponseStatus(event, 400);
          return {
            error: err instanceof Error ? err.message : "invalid budget",
          };
        }
      }),
    );

    h3.use(
      `${P}/memory`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        if (method !== "GET" && method !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const ctx = await requireSessionContext(event);
        if (!ctx) return { error: "unauthorized" };
        const access = { ownerEmail: ctx.ownerEmail, orgId: ctx.orgId };
        const query = getQuery(event);
        const body =
          method === "POST"
            ? ((await readBody(event)) as Record<string, unknown>)
            : null;
        const scopeId =
          typeof query.scopeId === "string"
            ? query.scopeId
            : typeof body?.scopeId === "string"
              ? body.scopeId
              : "";
        const scope = (await listIntegrationScopes(access)).find(
          (item) => item.id === scopeId,
        );
        if (!scope) {
          setResponseStatus(event, 404);
          return { error: "integration scope not found" };
        }
        if (method === "GET") {
          return { memories: await listIntegrationMemory(scope.id) };
        }
        const admin = await checkOrgAdmin(event);
        if (!admin.ok) return { error: admin.error };
        if (body?.action === "remember") {
          return {
            memory: await rememberForIntegrationScope(
              {
                name: stringifyValue(body.name ?? ""),
                description: stringifyValue(body.description ?? ""),
                content: stringifyValue(body.content ?? ""),
              },
              scope.id,
            ),
          };
        }
        if (body?.action === "forget") {
          return {
            memory: await forgetIntegrationMemory(
              { name: stringifyValue(body.name ?? "") },
              scope.id,
            ),
          };
        }
        setResponseStatus(event, 400);
        return { error: "unsupported memory action" };
      }),
    );

    mountForPlatform(
      "slack",
      `${P}/slack/manifest`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const oauthRedirectUrl = resolveOAuthRedirectUri(
          event,
          `${P}/slack/oauth/callback`,
        );
        const eventsRequestUrl = resolveOAuthRedirectUri(
          event,
          `${P}/slack/webhook`,
        );
        const interactivityRequestUrl = resolveOAuthRedirectUri(
          event,
          `${P}/slack/interactions`,
        );
        if (
          !oauthRedirectUrl ||
          !eventsRequestUrl ||
          !interactivityRequestUrl
        ) {
          setResponseStatus(event, 400);
          return { error: "Slack manifest URLs are not allowed." };
        }
        setResponseHeader(
          event,
          "content-disposition",
          'attachment; filename="agent-native-slack-manifest.json"',
        );
        return buildSlackAgentManifest({
          oauthRedirectUrl,
          eventsRequestUrl,
          interactivityRequestUrl,
        });
      }),
    );

    mountForPlatform(
      "slack",
      `${P}/slack/oauth/install`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const session = await getSession(event);
        if (!session?.email) {
          setResponseStatus(event, 401);
          return { error: "Sign in before connecting Slack." };
        }
        const privilegedRefusal = privilegedRequestRefusal(
          event,
          session.email,
        );
        if (privilegedRefusal) return privilegedRefusal;
        const org = await getIntegrationOrgContext(event);
        const userOnlyRequest = getQuery(event).mode === "user";
        try {
          // A personal grant belongs to the signed-in member, so only bot
          // installs need an org owner or admin.
          if (!userOnlyRequest) {
            assertSlackInstallAccess({
              email: session.email,
              orgId: org.orgId ?? null,
              orgRole: org.role ?? null,
            });
          }
        } catch (err) {
          setResponseStatus(event, 403);
          return {
            error: err instanceof Error ? err.message : "Slack access denied",
          };
        }
        const requestScope = verifiedRequestScope(org.orgId);
        return await runWithRequestContext(
          {
            userEmail: session.email,
            ...integrationRequestContext(requestScope),
          },
          async () => {
            const clientId = await resolveSecret("SLACK_CLIENT_ID");
            const clientSecret = await resolveSecret("SLACK_CLIENT_SECRET");
            // Only a bot install registers event and interactivity webhooks,
            // which is what the signing secret verifies.
            const signingSecret = userOnlyRequest
              ? true
              : await resolveSecret("SLACK_SIGNING_SECRET");
            if (!clientId || !clientSecret || !signingSecret) {
              setResponseStatus(event, 503);
              return {
                error: userOnlyRequest
                  ? "Slack OAuth is not configured. Add the Slack client id and client secret first."
                  : "Slack OAuth is not configured. Add the Slack client id, client secret, and signing secret first.",
              };
            }
            const redirectUri = resolveOAuthRedirectUri(
              event,
              `${P}/slack/oauth/callback`,
            );
            if (!redirectUri) {
              setResponseStatus(event, 400);
              return { error: "Slack OAuth redirect URL is not allowed." };
            }
            const query = getQuery(event);
            const userOnly = userOnlyRequest;
            // Fail closed: user-only installs exist only for workspaces the
            // deployment explicitly allows.
            const gate = userOnly ? resolveSlackUserInstallGate() : null;
            if (gate && gate.allowlist.length === 0 && !gate.bootstrap) {
              setResponseStatus(event, 403);
              return {
                error:
                  "Slack user authorization is not enabled for this deployment.",
              };
            }
            if (userOnly && session.authUserId === undefined) {
              setResponseStatus(event, 403);
              return {
                error:
                  "Slack user authorization needs a signed-in account identity.",
              };
            }
            const state = encodeOAuthState({
              redirectUri,
              owner: session.email,
              orgId: org.orgId ?? undefined,
              app: userOnly ? SLACK_USER_INSTALL_APP : "agent-native:slack",
              addAccount: true,
              // Bind a personal grant to the initiating auth principal, not
              // only its email, which another principal could later reuse.
              ...(userOnly
                ? { flowId: `principal:${session.authUserId}` }
                : {}),
              returnUrl:
                typeof query.return === "string" ? query.return : "/messaging",
            });
            if (gate) {
              return sendRedirect(
                event,
                buildSlackUserAuthorizeUrl({
                  clientId,
                  redirectUri,
                  state,
                  userScopes: SLACK_USER_READ_SCOPES,
                  // A single pinned workspace skips the workspace picker; with
                  // several (or none yet) the provider decides.
                  ...(gate.allowlist.length === 1
                    ? { teamId: gate.allowlist[0] }
                    : {}),
                }),
                302,
              );
            }
            return sendRedirect(
              event,
              buildSlackAuthorizeUrl({ clientId, redirectUri, state }),
              302,
            );
          },
        );
      }),
    );

    mountForPlatform(
      "slack",
      `${P}/slack/oauth/callback`,
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const query = getQuery(event);
        if (typeof query.error === "string") {
          return oauthErrorPage("Slack authorization was canceled or denied.");
        }
        const fallbackRedirect = resolveOAuthRedirectUri(
          event,
          `${P}/slack/oauth/callback`,
        );
        if (!fallbackRedirect) {
          return oauthErrorPage("Slack OAuth redirect URL is not allowed.");
        }
        const state = decodeOAuthState(
          typeof query.state === "string" ? query.state : undefined,
          fallbackRedirect,
        );
        if (!state.ok) {
          logOAuthStateDecodeFailure(event, state.reason, "slack");
          return oauthErrorPage(
            "Your Slack install session expired or changed. Sign in and start again.",
          );
        }
        const session = await getSession(event);
        const org = await getIntegrationOrgContext(event);
        const userOnlyInstall = state.app === SLACK_USER_INSTALL_APP;
        if (
          (state.app !== "agent-native:slack" && !userOnlyInstall) ||
          !session?.email ||
          !state.owner ||
          session.email.toLowerCase() !== state.owner.toLowerCase() ||
          (state.orgId ?? null) !== (org.orgId ?? null)
        ) {
          return oauthErrorPage(
            "Your Slack install session expired or changed. Sign in and start again.",
          );
        }
        // The start refuses an identity every visitor shares; a state minted
        // before that check must not install either.
        if (refusesPrivilegedOAuthCallback(session.email, event)) {
          return oauthErrorPage(PRIVILEGED_OPERATION_REFUSED_MESSAGE);
        }
        const code = typeof query.code === "string" ? query.code : null;
        if (!code) return oauthErrorPage("Slack did not return an OAuth code.");
        if (
          userOnlyInstall &&
          (session.authUserId === undefined ||
            state.flowId !== `principal:${session.authUserId}`)
        ) {
          return oauthErrorPage(
            "Your Slack install session expired or changed. Sign in and start again.",
          );
        }
        try {
          const access = userOnlyInstall
            ? userOnlyAccess(session.email, org.orgId)
            : assertSlackInstallAccess({
                email: session.email,
                orgId: org.orgId ?? null,
                orgRole: org.role ?? null,
              });
          const requestScope = verifiedRequestScope(access.orgId);
          return await runWithRequestContext(
            {
              userEmail: access.ownerEmail,
              ...(userOnlyInstall && session.authUserId
                ? { authUserId: session.authUserId }
                : {}),
              ...integrationRequestContext(requestScope),
            },
            async () => {
              const installOwnerOrgId = access.orgId ?? null;
              if (!userOnlyInstall) {
                try {
                  const recordedOrgId = await assertCanReplaceIntegrationOwner(
                    "slack",
                    access.ownerEmail,
                  );
                  if (
                    recordedOrgId !== undefined &&
                    recordedOrgId !== installOwnerOrgId
                  ) {
                    setResponseStatus(event, 409);
                    return oauthErrorPage(
                      "Switch to the organization that manages Slack, then install again.",
                    );
                  }
                } catch (err) {
                  if (!isError(err) || err.statusCode !== 403) throw err;
                  setResponseStatus(event, 403);
                  return oauthErrorPage(
                    "Slack is managed by another organization on this deployment.",
                  );
                }
              }
              const clientId = await resolveSecret("SLACK_CLIENT_ID");
              const clientSecret = await resolveSecret("SLACK_CLIENT_SECRET");
              if (!clientId || !clientSecret) {
                return oauthErrorPage("Slack OAuth is not configured.");
              }
              const oauth = await exchangeSlackOAuthCode({
                code,
                clientId,
                clientSecret,
                redirectUri: state.redirectUri,
              });
              if (userOnlyInstall) {
                // User-only installs store a personal grant and never a bot
                // installation. The gate is re-checked here because the team
                // id is only known after the exchange.
                const gate = resolveSlackUserInstallGate();
                if (gate.allowlist.length === 0 && !gate.bootstrap) {
                  return oauthErrorPage(
                    "Slack user authorization is not enabled for this deployment.",
                  );
                }
                const userToken = oauth.authed_user?.access_token;
                if (!userToken) {
                  return oauthErrorPage(
                    "Slack returned no user authorization. Please retry.",
                  );
                }
                const userHealth = await testSlackAuth(userToken);
                if (!userHealth.ok) {
                  return oauthErrorPage(
                    "Slack connected, but the user token could not be verified. Please retry.",
                  );
                }
                if (
                  oauth.team?.id &&
                  userHealth.teamId &&
                  oauth.team.id !== userHealth.teamId
                ) {
                  return oauthErrorPage(
                    "Slack returned inconsistent workspace details. Please retry.",
                  );
                }
                await installSlackUserGrant({
                  response: oauth,
                  allowlist: gate.allowlist,
                  bootstrap: gate.bootstrap,
                  operationId: slackUserInstallOperationId(
                    `${oauth.team?.id ?? ""}:${oauth.authed_user?.id ?? ""}:${code}`,
                  ),
                });
                return oauthCallbackResponse(event, "Slack", {
                  addAccount: true,
                  appName: "Agent-Native",
                  returnUrl: state.returnUrl || "/messaging",
                });
              }
              const health = await testSlackAuth(oauth.access_token || "");
              if (!health.ok) {
                return oauthErrorPage(
                  "Slack connected, but the bot token could not be verified. Please retry.",
                );
              }
              if (
                oauth.team?.id &&
                health.teamId &&
                oauth.team.id !== health.teamId
              ) {
                return oauthErrorPage(
                  "Slack returned inconsistent workspace details. Please retry.",
                );
              }
              const input = slackOAuthResponseToInstallation(oauth, access);
              const installation = await upsertIntegrationInstallation({
                ...input,
                health: health.health,
                healthCheckedAt: health.checkedAt,
                lastHealthyAt: health.checkedAt,
              });
              await saveIntegrationConfig(
                "slack",
                {
                  enabled: true,
                  managedOAuth: true,
                  ownerOrgId: installOwnerOrgId,
                },
                "default",
                access.ownerEmail,
              );
              return oauthCallbackResponse(
                event,
                installation.teamName || installation.enterpriseName || "Slack",
                {
                  addAccount: true,
                  appName: "Agent-Native",
                  returnUrl: state.returnUrl || "/messaging",
                },
              );
            },
          );
        } catch (err) {
          console.error("[slack] OAuth callback failed:", err);
          return oauthErrorPage("Slack connection failed. Please try again.");
        }
      }),
    );

    h3.use(
      `${P}`,
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        const raw = (event.path || "/").split("?")[0].replace(/^\//, "");
        const parts = raw.split("/").filter(Boolean);

        if (parts[0] === "status" && parts.length === 1) return;
        if (parts[0] === "task-queue") return;
        if (parts[0] === "remote") return;
        if (parts[0] === "process-task") return;
        if (parts[0] === "retry-stuck-tasks") return;
        if (parts[0] === "process-a2a-continuation") return;
        if (
          parts[0] === "installations" ||
          parts[0] === "scopes" ||
          parts[0] === "budgets" ||
          parts[0] === "memory"
        ) {
          setResponseStatus(event, 404);
          return { error: "Not found" };
        }

        const platform = parts[0];
        const action = parts[1];

        if (!platform) {
          setResponseStatus(event, 404);
          return { error: "Platform required" };
        }

        const adapter = adapterMap.get(platform);
        if (!adapter) {
          setResponseStatus(event, 404);
          return { error: `Unknown platform: ${platform}` };
        }

        if (event.context) {
          event.context.params = {
            ...event.context.params,
            platform,
          };
        }

        if (action === "status" && method === "GET") {
          const ctx = await requireSessionContext(event);
          if (!ctx) return { error: "unauthorized" };
          const baseUrl = getBaseUrl(event);
          const status = await withCredentialContext(
            toCredentialContext(ctx),
            () => adapter.getStatus(baseUrl),
          );
          const config = await getIntegrationConfig(platform);
          status.enabled = !!config?.configData?.enabled;
          status.webhookUrl = `${baseUrl}${P}/${platform}/webhook`;
          if (!status.requiredEnvKeys) {
            try {
              status.requiredEnvKeys = adapter.getRequiredEnvKeys();
            } catch {
              status.requiredEnvKeys = [];
            }
          }
          return status;
        }

        if (action === "webhook" && (method === "GET" || method === "POST")) {
          if (platform === "google-docs" && method === "POST") {
            const verified = await verifyGoogleDocsPushNotification({
              channelId: getRequestHeader(event, "x-goog-channel-id"),
              channelToken: getRequestHeader(event, "x-goog-channel-token"),
              resourceId: getRequestHeader(event, "x-goog-resource-id"),
            });
            if (!verified) {
              setResponseStatus(event, 401);
              return { ok: false, error: "unauthorized" };
            }
            const config = await getIntegrationConfig(platform);
            if (!config?.configData?.enabled) {
              setResponseStatus(event, 404);
              return {
                ok: false,
                error: `Integration ${platform} is not enabled`,
              };
            }
            handlePushNotification().catch((err) => {
              console.error("[google-docs] Push handler error:", err);
            });
            return "ok";
          }

          const loadedConfig = await getIntegrationConfig(platform);
          let config = loadedConfig;
          let channelOrgId = storedIntegrationOwnerOrgId(loadedConfig);
          let lookupFailed = false;
          if (channelOrgId === undefined) {
            try {
              channelOrgId = await integrationOwnerOrgId(
                loadedConfig?.owner ?? undefined,
              );
            } catch (err) {
              console.error(
                `[integrations] ${platform} channel organization lookup failed:`,
                err,
              );
              lookupFailed = true;
            }
            if (!lookupFailed && loadedConfig?.owner?.trim()) {
              config = {
                ...loadedConfig,
                configData: {
                  ...loadedConfig.configData,
                  ownerOrgId: channelOrgId,
                },
              };
              try {
                await saveIntegrationConfig(
                  platform,
                  config.configData,
                  "default",
                  loadedConfig.owner,
                );
              } catch (err) {
                console.error(
                  `[integrations] ${platform} channel organization could not be recorded:`,
                  err,
                );
              }
            }
          }
          if (lookupFailed) {
            setResponseStatus(event, 503);
            return "unavailable";
          }
          const credentialContext =
            await credentialContextForIntegrationConfig(config);
          const verificationContext = credentialContext
            ? { ...credentialContext, skipUserScopeSecrets: true }
            : null;

          const verification = await withCredentialContext(
            verificationContext,
            () => adapter.handleVerification(event),
          );

          if (method === "GET") {
            if (verification.handled) {
              setResponseStatus(event, 200);
              return verification.response ?? "ok";
            }
            setResponseStatus(event, 403);
            return { error: "Invalid webhook verification challenge" };
          }

          const isValid = await withCredentialContext(verificationContext, () =>
            adapter.verifyWebhook(event),
          );
          if (!isValid) {
            setResponseStatus(event, 401);
            return { error: "Invalid webhook signature" };
          }
          if (verification.handled) {
            setResponseStatus(event, 200);
            return verification.response ?? "ok";
          }

          if (!config?.configData?.enabled) {
            setResponseStatus(event, 404);
            return { error: `Integration ${platform} is not enabled` };
          }

          let incoming = await withCredentialContext(credentialContext, () =>
            adapter.parseIncomingMessage(event),
          );
          if (!incoming) {
            setResponseStatus(event, 200);
            return "ok";
          }
          if (adapter.hydrateIncomingIdentity) {
            try {
              incoming = await withCredentialContext(credentialContext, () =>
                adapter.hydrateIncomingIdentity!(incoming!),
              );
            } catch (err) {
              console.warn(
                `[integrations] Could not hydrate ${platform} sender identity:`,
                err instanceof Error ? err.message : err,
              );
            }
          }
          let defaultExecutionContext: IntegrationExecutionContext | null =
            null;
          if (
            incoming.platform === "slack" &&
            incoming.conversationType === "dm" &&
            !options?.resolveExecutionContext
          ) {
            try {
              defaultExecutionContext = await withCredentialContext(
                credentialContext,
                () => resolveDefaultIntegrationExecutionContext(incoming!),
              );
            } catch (err) {
              const declined =
                err instanceof IntegrationIdentityDeclinedError ? err : null;
              if (declined) {
                console.warn(
                  `[integrations] default Slack DM identity declined message:`,
                  declined.message,
                );
                if (adapter.sendSystemNotice) {
                  try {
                    await enqueueSystemNotice(
                      event,
                      incoming!,
                      declined.userFacingMessage,
                      {
                        dedupeKey: `decline:${incoming!.tenantId ?? "unknown"}:${incoming!.senderId ?? "unknown"}:${declined.reason}`,
                        dedupeTtlMs: DECLINE_NOTICE_DEDUPE_TTL_MS,
                      },
                    );
                  } catch (noticeErr) {
                    console.warn(
                      `[integrations] could not persist decline notice:`,
                      noticeErr instanceof Error
                        ? noticeErr.message
                        : noticeErr,
                    );
                    setResponseStatus(event, 500);
                    return { error: "notice enqueue failed" };
                  }
                }
              } else {
                console.error(
                  `[integrations] default Slack DM identity denied message:`,
                  err,
                );
              }
              setResponseStatus(event, 200);
              return "ok";
            }
          }
          let executionContext: IntegrationExecutionContext = {
            ownerEmail: `integration@${platform}`,
            orgId: null as string | null,
            principalType: "service" as const,
          };
          if (options?.resolveExecutionContext) {
            try {
              executionContext = await withCredentialContext(
                credentialContext,
                () =>
                  Promise.resolve(options.resolveExecutionContext!(incoming)),
              );
            } catch (err) {
              console.error(
                `[integrations] resolveExecutionContext denied message:`,
                err,
              );
              setResponseStatus(event, 200);
              return "ok";
            }
          } else if (defaultExecutionContext) {
            executionContext = defaultExecutionContext;
            if (defaultExecutionContext.anonymousMember) {
              if (!options?.allowAnonymousOrgScopedSlackDm) {
                const senderEmail =
                  typeof incoming.senderEmail === "string" &&
                  incoming.senderEmail.trim()
                    ? incoming.senderEmail.trim()
                    : null;
                const noticeText = senderEmail
                  ? `I couldn't match your Slack account to an organization member, so I can't run this request. Ask an organization admin to add ${senderEmail}, then try again.`
                  : "I couldn't verify your Slack account email, so I can't run this request. Ask an organization admin to reconnect Slack with the users:read.email scope, then try again.";
                if (adapter.sendSystemNotice) {
                  try {
                    await enqueueSystemNotice(event, incoming, noticeText, {
                      dedupeKey: `anonymous-tier-disabled:${incoming.tenantId ?? "unknown"}:${incoming.senderId ?? "unknown"}`,
                    });
                  } catch (noticeErr) {
                    console.warn(
                      `[integrations] could not persist unlinked-member notice:`,
                      noticeErr instanceof Error
                        ? noticeErr.message
                        : noticeErr,
                    );
                    setResponseStatus(event, 500);
                    return { error: "notice enqueue failed" };
                  }
                }
                setResponseStatus(event, 200);
                return "ok";
              }
              incoming.identityNote =
                "Caller is an unlinked Slack workspace member running with organization-wide visibility only; personal or privately-shared data is not accessible. They can get personal access by having an admin add their Slack email to the organization (or by reconnecting Slack with the users:read.email scope).";
              if (adapter.sendSystemNotice) {
                const senderEmail =
                  typeof incoming.senderEmail === "string" &&
                  incoming.senderEmail.trim()
                    ? incoming.senderEmail.trim()
                    : null;
                const noticeText = senderEmail
                  ? `Heads up: I couldn't match your Slack account to an organization member, so I can only use org-wide data. Ask an admin to add ${senderEmail} to the organization for personal access.`
                  : "Heads up: I couldn't verify your Slack account's email, so I can only use org-wide data. Ask an admin to update the Slack connection with the users:read.email scope for personal access.";
                try {
                  await enqueueSystemNotice(event, incoming, noticeText, {
                    dedupeKey: `anonymous-tier:${incoming.tenantId ?? "unknown"}:${incoming.senderId ?? "unknown"}`,
                  });
                } catch (noticeErr) {
                  console.warn(
                    `[integrations] could not persist anonymous-tier notice:`,
                    noticeErr instanceof Error ? noticeErr.message : noticeErr,
                  );
                  setResponseStatus(event, 500);
                  return { error: "notice enqueue failed" };
                }
              }
            }
          } else if (options?.resolveOwner) {
            try {
              executionContext.ownerEmail = await withCredentialContext(
                credentialContext,
                () => Promise.resolve(options.resolveOwner!(incoming)),
              );
            } catch (err) {
              console.error(
                `[integrations] resolveOwner failed, using default:`,
                err,
              );
            }
          } else {
            try {
              executionContext = await withCredentialContext(
                credentialContext,
                () => resolveDefaultIntegrationExecutionContext(incoming!),
              );
            } catch (err) {
              console.error(
                `[integrations] default execution identity denied message:`,
                err,
              );
              setResponseStatus(event, 200);
              return "ok";
            }
          }
          if (channelOrgId) {
            let permitted = true;
            const runOwner = executionContext.ownerEmail.trim().toLowerCase();
            const isUserRun =
              executionContext.principalType === "user" ||
              !runOwner.startsWith("integration@");
            try {
              let runOrgId = executionContext.orgId;
              if (!runOrgId && executionContext.principalType === "user") {
                runOrgId = (
                  await resolveIntegrationRequestScope({
                    ownerEmail: executionContext.ownerEmail,
                    principalType: "user",
                  })
                ).orgId;
              }
              if (runOrgId && runOrgId !== channelOrgId) {
                permitted = false;
              } else if (
                !runOrgId &&
                executionContext.principalType === "user"
              ) {
                permitted = false;
              } else if (isUserRun) {
                permitted = await isOrgMember(channelOrgId, runOwner);
              }
            } catch (err) {
              console.error(
                `[integrations] ${platform} channel organization check failed:`,
                err,
              );
              lookupFailed = true;
            }
            if (lookupFailed) {
              setResponseStatus(event, 503);
              return "unavailable";
            }
            if (!permitted) {
              console.warn(
                `[integrations] ${platform} message ignored: sender is outside the channel's organization`,
              );
              setResponseStatus(event, 200);
              return "ok";
            }
          }
          if (executionContext.scopeId) {
            incoming.integrationScopeId = executionContext.scopeId;
          }
          const result = await handleWebhook(event, {
            adapter,
            systemPrompt: baseSystemPrompt,
            actions,
            initialToolNames,
            model,
            apiKey: getApiKey(),
            engine: options?.engine,
            appId: options?.appId,
            ownerEmail: executionContext.ownerEmail,
            orgId: executionContext.orgId,
            principalType: executionContext.principalType,
            beforeProcess: options?.beforeProcess,
            incoming,
          });
          setResponseStatus(event, result.status);
          return result.body;
        }

        // ─── POST /:platform/enable|disable ────────────────────
        if (
          (action === "enable" || action === "disable") &&
          method === "POST"
        ) {
          const adminCheck = await checkOrgAdmin(event);
          if (adminCheck.ok === false) return { error: adminCheck.error };
          const session = await getSession(event);
          const enabled = action === "enable";
          await channels.setEnabled(platform, enabled, {
            actorEmail: session?.email,
            baseUrl: getBaseUrl(event),
          });
          return { ok: true, platform, enabled };
        }

        if (action === "setup" && method === "POST") {
          const adminCheck = await checkOrgAdmin(event);
          if (adminCheck.ok === false) return { error: adminCheck.error };
          const ctx = await requireSessionContext(event);
          if (!ctx) return { error: "unauthorized" };
          const registration = await withCredentialContext(
            toCredentialContext(ctx),
            () => channels.registerWebhook(platform, getBaseUrl(event)),
          );
          if (registration.ok === false) {
            setResponseStatus(event, registration.statusCode);
            if (
              registration.statusCode === 429 &&
              typeof registration.retryAfterSeconds === "number" &&
              Number.isInteger(registration.retryAfterSeconds) &&
              registration.retryAfterSeconds > 0
            ) {
              setResponseHeader(
                event,
                "Retry-After",
                String(registration.retryAfterSeconds),
              );
            }
            return {
              error: registration.error,
              ...(registration.upstreamStatus !== undefined
                ? { upstreamStatus: registration.upstreamStatus }
                : {}),
              ...(registration.retryAfterSeconds !== undefined
                ? { retryAfterSeconds: registration.retryAfterSeconds }
                : {}),
            };
          }
          return { platform, ...registration };
        }

        setResponseStatus(event, 404);
        return { error: "Not found" };
      }),
    );

    if (
      !isInBackgroundFunctionRuntime() &&
      !isInIntegrationRecoveryRuntime() &&
      !isServerlessRuntime()
    ) {
      startPendingTasksRetryJob({
        webhookBaseUrl: getAppConfig().integrations.webhookBaseUrl,
      });
      startA2AContinuationRetryJob(adapterMap);
      startRemoteCommandsRetryJob();
      startRemotePushDeliveryJob();

      let googleDocsStartTimer: ReturnType<typeof setTimeout> | null = null;
      if (adapterMap.has("google-docs")) {
        googleDocsStartTimer = setTimeout(() => {
          googleDocsStartTimer = null;
          void runGoogleDocsPollerTransition(async () => {
            const config = await getIntegrationConfig("google-docs");
            const ownerEmail = config?.owner?.trim();
            if (!config?.configData?.enabled) return;
            if (!ownerEmail) {
              console.error(
                "[google-docs] Cannot start poller without a configured owner",
              );
              return;
            }
            await startGoogleDocsPoller(
              createGoogleDocsPollerOptions(ownerEmail),
            );
          });
        }, 2000);
        googleDocsStartTimer.unref?.();
      }

      const stopIntegrationBackgroundJobs = async () => {
        await Promise.all([
          stopPendingTasksRetryJob(),
          stopA2AContinuationRetryJob(),
          stopRemoteCommandsRetryJob(),
          stopRemotePushDeliveryJob(),
        ]);
        if (googleDocsStartTimer) {
          clearTimeout(googleDocsStartTimer);
          googleDocsStartTimer = null;
        }
        if (adapterMap.has("google-docs")) {
          await runGoogleDocsPollerTransition(() =>
            stopGoogleDocsPoller({ shuttingDown: true }),
          );
        }
      };
      registerBackgroundJobStop(stopIntegrationBackgroundJobs);
    }

    if (process.env.DEBUG)
      console.log(
        `[integrations] Mounted integration routes for: ${adapters.map((a) => a.platform).join(", ")}`,
      );
  };
}

export const defaultIntegrationsPlugin = createIntegrationsPlugin();

function getBaseUrl(event: any): string {
  try {
    const headers = event.node?.req?.headers || event.headers || {};
    const getHeader = (name: string) =>
      typeof headers.get === "function"
        ? headers.get(name)
        : (headers as Record<string, string>)[name];
    const proto = getHeader("x-forwarded-proto") || "http";
    const host = getHeader("host") || "localhost:3000";
    return withConfiguredAppBasePath(`${proto}://${host}`);
  } catch {
    return withConfiguredAppBasePath("http://localhost:3000");
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readComputerCapabilities(value: unknown) {
  const input = readObject(value);
  const readSurface = (surface: unknown, desktop = false) => {
    const record = readObject(surface);
    if (!record) return undefined;
    return {
      observe: record.observe === true,
      control: record.control === true,
      ...(desktop
        ? {
            accessibility: record.accessibility === true,
            screenCapture: record.screenCapture === true,
          }
        : {}),
      provider: readString(record.provider) ?? null,
      version: readString(record.version) ?? null,
    };
  };
  return {
    browser: readSurface(input?.browser),
    desktop: readSurface(input?.desktop, true),
  };
}

function readRemoteExecutionCapabilities(
  value: unknown,
): RemoteExecutionCapabilities {
  const input = readObject(value);
  if (!input) return {};
  const backend = readString(input.backend);
  const persistence = readString(input.persistence);
  const list = (candidate: unknown, max: number) =>
    [
      ...new Set(
        Array.isArray(candidate)
          ? candidate
              .filter((entry): entry is string => typeof entry === "string")
              .map((entry) => entry.trim().slice(0, 120))
              .filter(Boolean)
          : [],
      ),
    ].slice(0, max);
  return {
    ...(backend === "desktop" ||
    backend === "container" ||
    backend === "kubernetes" ||
    backend === "external"
      ? { backend }
      : {}),
    workloads: list(
      input.workloads,
      16,
    ) as RemoteExecutionCapabilities["workloads"],
    engines: list(input.engines, 32),
    ...(typeof input.acceptsScheduledWork === "boolean"
      ? { acceptsScheduledWork: input.acceptsScheduledWork }
      : {}),
    ...(persistence === "local-files" ||
    persistence === "persistent-volume" ||
    persistence === "ephemeral"
      ? { persistence }
      : {}),
    adapters: list(input.adapters, 32),
  };
}

function readBrowserSession(value: unknown) {
  if (value === null) return null;
  const input = readObject(value);
  if (!input) return null;
  const handle = readString(input.handle);
  const origin = readString(input.origin);
  const title = readString(input.title);
  if (
    input.version !== 1 ||
    !handle ||
    handle.length > 128 ||
    !/^bsn_[0-9a-f-]+$/i.test(handle) ||
    !origin ||
    origin.length > 2_048 ||
    !title ||
    title.length > 512
  ) {
    return null;
  }
  try {
    const url = new URL(origin);
    if (
      url.origin !== origin ||
      (url.protocol !== "http:" && url.protocol !== "https:")
    ) {
      return null;
    }
  } catch {
    return null;
  }
  return { version: 1, handle, origin, title };
}

function advertisedComputerOperationClasses(
  device: Pick<RemoteDevice, "metadata">,
): ComputerOperationClass[] {
  const capabilities = getRemoteComputerCapabilities(device);
  const classes: ComputerOperationClass[] = [];
  if (capabilities?.browser?.observe) classes.push("browser.observe");
  if (capabilities?.browser?.control) classes.push("browser.control");
  if (capabilities?.desktop?.observe) classes.push("desktop.observe");
  if (capabilities?.desktop?.control) classes.push("desktop.control");
  return classes;
}

function readComputerApprovalStatus(value: unknown) {
  return value === "pending" ||
    value === "approved" ||
    value === "denied" ||
    value === "consumed" ||
    value === "expired"
    ? value
    : undefined;
}

function computerSupervisionRouteError(event: any, error: unknown) {
  if (error instanceof ComputerSupervisionError) {
    const status =
      error.code === "expired-lease"
        ? 410
        : error.code === "replay"
          ? 409
          : error.code === "approval-required" ||
              error.code === "approval-denied"
            ? 403
            : 400;
    setResponseStatus(event, status);
    return { error: error.message, code: error.code };
  }
  throw error;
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

/** A personal grant needs the signed-in member, not an org owner or admin. */
function userOnlyAccess(email: string, orgId: string | null | undefined) {
  const ownerEmail = email.trim().toLowerCase();
  const org = orgId?.trim() || null;
  return org
    ? {
        ownerEmail,
        orgId: org,
        secretScope: "org" as const,
        secretScopeId: org,
      }
    : {
        ownerEmail,
        orgId: null,
        secretScope: "user" as const,
        secretScopeId: ownerEmail,
      };
}
