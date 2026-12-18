import { createHmac } from "node:crypto";

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";
import { decodeOAuthState, encodeOAuthState } from "../server/google-oauth.js";
import { ForbiddenError } from "../sharing/errors.js";
import { IntegrationIdentityDeclinedError } from "./identity.js";
import { createIntegrationsPlugin } from "./plugin.js";
import type { PlatformAdapter } from "./types.js";

const getSessionMock = vi.hoisted(() => vi.fn());
const isLoopbackRequestMock = vi.hoisted(() => vi.fn(() => true));
const getOrgContextMock = vi.hoisted(() =>
  vi.fn(async () => ({ orgId: "org-qa", role: "owner" })),
);
const hasForbiddenOrgScopeMock = vi.hoisted(() => vi.fn(() => false));
const resolveOrgScopeForEmailMock = vi.hoisted(() =>
  vi.fn(async () => ({ status: "organization", orgId: "org-owner" })),
);
const runWithRequestContextMock = vi.hoisted(() =>
  vi.fn((_ctx: unknown, fn: () => unknown) => fn()),
);
const resolveSecretMock = vi.hoisted(() => vi.fn(() => null));
const installSlackUserGrantMock = vi.hoisted(() => vi.fn());
const getIntegrationConfigMock = vi.hoisted(() =>
  vi.fn(async () => ({ configData: { enabled: false } })),
);
const saveIntegrationConfigMock = vi.hoisted(() => vi.fn());
const readOrgMemberRoleMock = vi.hoisted(() =>
  vi.fn(async (): Promise<string | null> => null),
);
const isOrgMemberMock = vi.hoisted(() =>
  vi.fn(async (): Promise<boolean> => false),
);
const canManageDeploymentWithoutOrgMock = vi.hoisted(() =>
  vi.fn((): boolean => false),
);
const startGoogleDocsPollerMock = vi.hoisted(() => vi.fn());
const stopGoogleDocsPollerMock = vi.hoisted(() => vi.fn(async () => {}));
const handlePushNotificationMock = vi.hoisted(() => vi.fn());
const verifyGoogleDocsPushNotificationMock = vi.hoisted(() =>
  vi.fn(async () => true),
);
const processIntegrationTaskMock = vi.hoisted(() => vi.fn());
const recordIntegrationResponseDeliveryMock = vi.hoisted(() => vi.fn());
const handleWebhookMock = vi.hoisted(() =>
  vi.fn(async () => ({ status: 200, body: "ok" })),
);
const resourceGetByPathMock = vi.hoisted(() => vi.fn(async () => null));
const resourceListMock = vi.hoisted(() => vi.fn(async () => []));
const resourceListAccessibleMock = vi.hoisted(() => vi.fn(async () => []));
const resourceGetMock = vi.hoisted(() => vi.fn(async () => null));
const claimPendingTaskMock = vi.hoisted(() => vi.fn());
const getPendingTaskMock = vi.hoisted(() => vi.fn());
const failIntegrationCampaignTaskDeliveryContainmentMock = vi.hoisted(() =>
  vi.fn(async () => true),
);
const markTaskCompletedMock = vi.hoisted(() => vi.fn());
const markTaskFailedMock = vi.hoisted(() => vi.fn());
const queueIntegrationFailureNoticeMock = vi.hoisted(() =>
  vi.fn(async () => "unavailable"),
);
const markTaskRetryableMock = vi.hoisted(() => vi.fn());
const markTaskDeliveryRetryableMock = vi.hoisted(() => vi.fn());
const stageTaskDeliveryPayloadMock = vi.hoisted(() => vi.fn());
const insertPendingTaskMock = vi.hoisted(() => vi.fn());
const retryStuckPendingTasksMock = vi.hoisted(() => vi.fn());
const getNextPendingTaskForThreadMock = vi.hoisted(() =>
  vi.fn(async () => null),
);
const dispatchPendingIntegrationTaskMock = vi.hoisted(() => vi.fn());
const dispatchAutomationWebhookTaskMock = vi.hoisted(() => vi.fn());
const recoverDueIntegrationCampaignsMock = vi.hoisted(() =>
  vi.fn(async () => ({ selected: 0, dispatched: 0, skipped: 0, failed: 0 })),
);
const recoverDueA2AContinuationsMock = vi.hoisted(() =>
  vi.fn(async () => ({ dispatched: 0, failed: 0 })),
);
const processDueA2AContinuationsMock = vi.hoisted(() => vi.fn(async () => {}));
const startPendingTasksRetryJobMock = vi.hoisted(() => vi.fn());
const stopPendingTasksRetryJobMock = vi.hoisted(() => vi.fn());
const startRemoteCommandsRetryJobMock = vi.hoisted(() => vi.fn());
const stopRemoteCommandsRetryJobMock = vi.hoisted(() => vi.fn());
const startRemotePushDeliveryJobMock = vi.hoisted(() => vi.fn());
const stopRemotePushDeliveryJobMock = vi.hoisted(() => vi.fn());
const processA2AContinuationByIdMock = vi.hoisted(() => vi.fn());
const recoverA2AContinuationAfterProcessorFailureMock = vi.hoisted(() =>
  vi.fn(),
);
const reconcileTerminalA2AParentIfDisabledMock = vi.hoisted(() =>
  vi.fn(async () => false),
);
const failA2AContinuationMock = vi.hoisted(() => vi.fn());
const failDisabledIntegrationCampaignTaskMock = vi.hoisted(() => vi.fn());
const completeIntegrationCampaignTaskAfterA2AMock = vi.hoisted(() =>
  vi.fn(async () => true),
);
const refreshIntegrationCampaignTaskA2AReceiptRetryMock = vi.hoisted(() =>
  vi.fn(async () => true),
);
const terminalizeIntegrationCampaignForTaskMock = vi.hoisted(() => vi.fn());
const transitionIntegrationCampaignTaskToA2AReceiptRetryMock = vi.hoisted(() =>
  vi.fn(async () => true),
);
const transitionIntegrationCampaignTaskToDeliveryRetryMock = vi.hoisted(() =>
  vi.fn(async () => true),
);
const waitForA2AIntegrationCampaignMock = vi.hoisted(() =>
  vi.fn(async () => true),
);
const getA2AContinuationTaskOutcomeMock = vi.hoisted(() =>
  vi.fn(async () => "active"),
);
const claimIntegrationCampaignDeliveryForTaskMock = vi.hoisted(() => vi.fn());
const completeIntegrationCampaignTaskMock = vi.hoisted(() =>
  vi.fn(async () => true),
);
const failIntegrationCampaignMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock("../deploy/route-discovery.js", () => ({
  getMissingDefaultPlugins: vi.fn(async () => []),
}));

vi.mock("../server/auth.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/auth.js")>()),
  getSession: getSessionMock,
}));

vi.mock("../server/credential-provider.js", async () => {
  const actual = await vi.importActual<
    typeof import("../server/credential-provider.js")
  >("../server/credential-provider.js");
  return { ...actual, resolveSecret: resolveSecretMock };
});

vi.mock(
  "../server/personal-provider-key-policy.js",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../server/personal-provider-key-policy.js")
    >()),
    readOrgMemberRole: readOrgMemberRoleMock,
  }),
);

vi.mock("../org/membership.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../org/membership.js")>()),
  isOrgMember: isOrgMemberMock,
}));

vi.mock("../org/orgless-access.js", () => ({
  canManageDeploymentWithoutOrg: canManageDeploymentWithoutOrgMock,
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: getOrgContextMock,
  hasForbiddenOrgScope: hasForbiddenOrgScopeMock,
  hasOrgScopeResolutionUnavailable: () => false,
  resolveOrgScopeForEmail: resolveOrgScopeForEmailMock,
}));

vi.mock("../server/request-context.js", () => ({
  getRequestContext: vi.fn(() => undefined),
  getRequestRunContext: vi.fn(() => undefined),
  hasRequestContext: vi.fn(() => false),
  markRequestBoundaryInstalled: vi.fn(),
  runWithRequestContext: runWithRequestContextMock,
}));

vi.mock("./slack-user-install.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./slack-user-install.js")>()),
  installSlackUserGrant: installSlackUserGrantMock,
}));

vi.mock("./config-store.js", () => ({
  getIntegrationConfig: getIntegrationConfigMock,
  saveIntegrationConfig: saveIntegrationConfigMock,
}));

vi.mock("./pending-tasks-retry-job.js", () => ({
  startPendingTasksRetryJob: startPendingTasksRetryJobMock,
  stopPendingTasksRetryJob: stopPendingTasksRetryJobMock,
  retryStuckPendingTasks: retryStuckPendingTasksMock,
}));

vi.mock("./remote-retry-job.js", () => ({
  startRemoteCommandsRetryJob: startRemoteCommandsRetryJobMock,
  stopRemoteCommandsRetryJob: stopRemoteCommandsRetryJobMock,
}));

vi.mock("./remote-push-delivery-job.js", () => ({
  startRemotePushDeliveryJob: startRemotePushDeliveryJobMock,
  stopRemotePushDeliveryJob: stopRemotePushDeliveryJobMock,
}));

vi.mock("./integration-campaign-recovery.js", () => ({
  recoverDueIntegrationCampaigns: recoverDueIntegrationCampaignsMock,
}));

vi.mock("./integration-campaigns-store.js", () => ({
  claimIntegrationCampaignDeliveryForTask:
    claimIntegrationCampaignDeliveryForTaskMock,
  completeIntegrationCampaignTaskAfterA2A:
    completeIntegrationCampaignTaskAfterA2AMock,
  completeIntegrationCampaignTask: completeIntegrationCampaignTaskMock,
  failIntegrationCampaignTaskDeliveryContainment:
    failIntegrationCampaignTaskDeliveryContainmentMock,
  failIntegrationCampaign: failIntegrationCampaignMock,
  failDisabledIntegrationCampaignTask: failDisabledIntegrationCampaignTaskMock,
  refreshIntegrationCampaignTaskA2AReceiptRetry:
    refreshIntegrationCampaignTaskA2AReceiptRetryMock,
  terminalizeIntegrationCampaignForTask:
    terminalizeIntegrationCampaignForTaskMock,
  transitionIntegrationCampaignTaskToDeliveryRetry:
    transitionIntegrationCampaignTaskToDeliveryRetryMock,
  transitionIntegrationCampaignTaskToA2AReceiptRetry:
    transitionIntegrationCampaignTaskToA2AReceiptRetryMock,
  waitForA2AIntegrationCampaign: waitForA2AIntegrationCampaignMock,
}));

vi.mock("./a2a-continuations-store.js", () => ({
  ensureA2AContinuationsTable: vi.fn(async () => {}),
  failA2AContinuation: failA2AContinuationMock,
  getA2AContinuationTaskOutcome: getA2AContinuationTaskOutcomeMock,
}));

vi.mock("./a2a-continuation-processor.js", () => ({
  processA2AContinuationById: processA2AContinuationByIdMock,
  processDueA2AContinuations: processDueA2AContinuationsMock,
  recoverA2AContinuationAfterProcessorFailure:
    recoverA2AContinuationAfterProcessorFailureMock,
  recoverDueA2AContinuations: recoverDueA2AContinuationsMock,
  reconcileTerminalA2AParentIfDisabled:
    reconcileTerminalA2AParentIfDisabledMock,
}));

vi.mock("./integration-durable-dispatch.js", async () => {
  const actual = await vi.importActual<
    typeof import("./integration-durable-dispatch.js")
  >("./integration-durable-dispatch.js");
  return {
    ...actual,
    dispatchPendingIntegrationTask: dispatchPendingIntegrationTaskMock,
  };
});

vi.mock("./integration-failure-notice.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./integration-failure-notice.js")>()),
  queueIntegrationFailureNotice: queueIntegrationFailureNoticeMock,
}));

vi.mock("./google-docs-poller.js", () => ({
  startGoogleDocsPoller: startGoogleDocsPollerMock,
  stopGoogleDocsPoller: stopGoogleDocsPollerMock,
  handlePushNotification: handlePushNotificationMock,
  verifyGoogleDocsPushNotification: verifyGoogleDocsPushNotificationMock,
}));

vi.mock("../triggers/dispatcher.js", () => ({
  dispatchAutomationWebhookTask: dispatchAutomationWebhookTaskMock,
}));

vi.mock("../resources/store.js", () => ({
  SHARED_OWNER: "shared",
  WORKSPACE_OWNER: "workspace",
  organizationIdFromResourceOwner: () => null,
  sharedResourceOwner: (orgId?: string | null) =>
    orgId ? `organization:${orgId}` : "shared",
  workspaceResourceOwner: (orgId?: string | null) =>
    orgId ? `workspace:organization:${orgId}` : "workspace",
  isWorkspaceResourceOwner: (owner: string) =>
    owner === "workspace" || owner.startsWith("workspace:"),
  ensurePersonalDefaults: vi.fn(async () => {}),
  resourceGet: resourceGetMock,
  resourceGetMany: (ids: string[]) =>
    Promise.all(ids.map(() => resourceGetMock())),
  resourceGetManySettled: (ids: string[]) =>
    Promise.allSettled(ids.map(() => resourceGetMock())),
  withResourceReadSnapshot: (
    _owners: unknown,
    _paths: unknown,
    read: () => Promise<unknown>,
  ) => read(),
  resourceGetByPath: resourceGetByPathMock,
  resourceList: resourceListMock,
  resourceListAccessible: resourceListAccessibleMock,
}));

vi.mock("./pending-tasks-store.js", () => ({
  MAX_PENDING_TASK_ATTEMPTS: 3,
  MAX_RECOVERABLE_PENDING_TASK_AGE_MS: 24 * 60 * 60 * 1000,
  claimPendingTask: claimPendingTaskMock,
  getPendingTask: getPendingTaskMock,
  getNextPendingTaskForThread: getNextPendingTaskForThreadMock,
  insertPendingTask: insertPendingTaskMock,
  isDuplicateEventError: vi.fn(() => false),
  markTaskCompleted: markTaskCompletedMock,
  markTaskFailed: markTaskFailedMock,
  markTaskRetryable: markTaskRetryableMock,
  markTaskDeliveryRetryable: markTaskDeliveryRetryableMock,
  recordPendingTaskDispatchAttempt: vi.fn(),
  stageTaskDeliveryPayload: stageTaskDeliveryPayloadMock,
}));

vi.mock("./webhook-handler.js", async () => {
  const actual = await vi.importActual<typeof import("./webhook-handler.js")>(
    "./webhook-handler.js",
  );
  return {
    ...actual,
    handleWebhook: handleWebhookMock,
    processIntegrationTask: processIntegrationTaskMock,
    recordIntegrationResponseDelivery: recordIntegrationResponseDeliveryMock,
  };
});

const resolveDefaultExecutionContextMock = vi.hoisted(() =>
  vi.fn(async (incoming: { platform: string }) => ({
    ownerEmail: `integration@${incoming.platform}`,
    orgId: null,
    principalType: "service" as const,
  })),
);

vi.mock("./identity.js", async () => {
  const actual =
    await vi.importActual<typeof import("./identity.js")>("./identity.js");
  return {
    ...actual,
    resolveDefaultIntegrationExecutionContext:
      resolveDefaultExecutionContextMock,
  };
});

function createNitroApp(options?: { withCloseHook?: boolean }) {
  if (!options?.withCloseHook) {
    return { h3: { "~middleware": [] as any[] } };
  }
  const callbacks = new Map<string, Array<() => void | Promise<void>>>();
  return {
    h3: { "~middleware": [] as any[] },
    hooks: {
      hook(name: string, callback: () => void | Promise<void>) {
        const registered = callbacks.get(name) ?? [];
        registered.push(callback);
        callbacks.set(name, registered);
      },
      // Nitro's hooks run one after another in the order they were added.
      async callHook(name: string) {
        for (const callback of callbacks.get(name) ?? []) await callback();
      },
    },
  };
}

async function dispatch(
  nitroApp: any,
  pathname: string,
  method = "GET",
  body?: unknown,
  headers?: Record<string, string>,
) {
  const url = `https://app.test${pathname}`;
  const requestBody = body === undefined ? undefined : JSON.stringify(body);
  const event = {
    method,
    url: new URL(url),
    path: pathname,
    context: {},
    req: new Request(url, {
      method,
      body: requestBody,
      headers: {
        host: "app.test",
        "x-forwarded-proto": "https",
        ...(requestBody ? { "content-type": "application/json" } : {}),
        ...headers,
      },
    }),
    res: {
      status: 200,
      headers: new Headers(),
    },
    node: {
      req: {
        method,
        url: pathname,
        headers: {
          host: "app.test",
          "x-forwarded-proto": "https",
          ...(requestBody ? { "content-type": "application/json" } : {}),
          ...headers,
        },
      },
      res: {
        statusCode: 200,
        setHeader() {},
      },
    },
  };
  let index = 0;
  const next = async (): Promise<unknown> => {
    const middleware = nitroApp.h3["~middleware"][index++];
    if (!middleware) return { fellThrough: true };
    return middleware(event, next);
  };
  const responseBody = await next();
  return {
    body: responseBody,
    status: event.res.status,
    headers: event.res.headers,
  };
}

function slackRedirectHref(result: Awaited<ReturnType<typeof dispatch>>) {
  const location = result.headers.get("location");
  if (location) return location;
  const html = String((result.body as { body?: string })?.body ?? "");
  const href = html.match(/url=([^"\s]+)/)?.[1]?.replaceAll("&amp;", "&");
  if (!href) throw new Error("Expected a Slack authorize redirect");
  return href;
}

const adapter: PlatformAdapter = {
  platform: "fake",
  label: "Fake",
  getRequiredEnvKeys: () => [],
  handleVerification: async () => ({ handled: false }),
  verifyWebhook: async () => true,
  parseIncomingMessage: async () => null,
  sendResponse: async () => {},
  formatAgentResponse: (text: string) => ({ text, platformContext: {} }),
  getStatus: async () => ({
    platform: "fake",
    label: "Fake",
    enabled: false,
    configured: true,
  }),
};

function claimedTask(attempts: number) {
  return {
    id: `task-attempt-${attempts}`,
    platform: "fake",
    externalThreadId: "fake-thread",
    payload: JSON.stringify({
      incoming: {
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "retry this message",
        platformContext: {},
        timestamp: Date.now(),
      },
    }),
    ownerEmail: "owner+qa@example.com",
    orgId: null,
    status: "processing",
    attempts,
    errorMessage: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    completedAt: null,
  };
}

function signedTaskHeaders(taskId: string) {
  const secret = process.env.A2A_SECRET;
  if (!secret) throw new Error("A2A_SECRET must be set before signing a task");
  const timestamp = Date.now();
  const signature = createHmac("sha256", secret)
    .update(`${taskId}:${timestamp}`)
    .digest("hex");
  return { authorization: `Bearer ${timestamp}.${signature}` };
}

// Sweep dispatch prefers the deployment's configured URL over the request
// host, so these tests must not inherit one from the developer's shell.
function clearDeploymentUrlEnv() {
  for (const key of [
    "AGENT_NATIVE_SELF_DISPATCH_URL",
    "DEPLOY_PRIME_URL",
    "DEPLOY_URL",
    "URL",
    "APP_URL",
    "VITE_APP_URL",
    "BETTER_AUTH_URL",
    "VITE_BETTER_AUTH_URL",
  ]) {
    vi.stubEnv(key, undefined);
  }
  resetAppConfigForTests();
}

vi.mock("../server/loopback.js", async (importActual) => ({
  ...(await importActual<typeof import("../server/loopback.js")>()),
  isLoopbackRequest: isLoopbackRequestMock,
}));

describe("integrations plugin routes", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalA2ASecret = process.env.A2A_SECRET;
  const originalNetlify = process.env.NETLIFY;

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_APP_BASE_PATH;
    delete process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
    delete process.env.AGENT_NATIVE_INTEGRATION_PLATFORMS;
    resetAppConfigForTests();
    process.env.NODE_ENV = originalNodeEnv;
    if (originalNetlify === undefined) {
      delete process.env.NETLIFY;
    } else {
      process.env.NETLIFY = originalNetlify;
    }
    if (originalA2ASecret === undefined) {
      delete process.env.A2A_SECRET;
    } else {
      process.env.A2A_SECRET = originalA2ASecret;
    }
    vi.clearAllMocks();
    getIntegrationConfigMock.mockImplementation(async () => ({
      configData: { enabled: false },
      owner: null,
    }));
    getOrgContextMock.mockResolvedValue({ orgId: "org-qa", role: "owner" });
    readOrgMemberRoleMock.mockResolvedValue(null);
    isOrgMemberMock.mockResolvedValue(false);
    canManageDeploymentWithoutOrgMock.mockReturnValue(false);
    hasForbiddenOrgScopeMock.mockReturnValue(false);
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-owner",
    });
    runWithRequestContextMock.mockImplementation(
      (_ctx: unknown, fn: () => unknown) => fn(),
    );
    resolveSecretMock.mockReset();
    resolveSecretMock.mockReturnValue(null);
    handleWebhookMock.mockResolvedValue({ status: 200, body: "ok" });
    dispatchAutomationWebhookTaskMock.mockResolvedValue("completed");
    handlePushNotificationMock.mockReset();
    handlePushNotificationMock.mockResolvedValue(undefined);
    verifyGoogleDocsPushNotificationMock.mockReset();
    verifyGoogleDocsPushNotificationMock.mockResolvedValue(true);
    retryStuckPendingTasksMock.mockResolvedValue({
      selected: 0,
      dispatched: 0,
      markedFailed: 0,
      skipped: 0,
      dispatchFailed: 0,
    });
    resourceGetByPathMock.mockImplementation(async () => null);
  });

  it.each([
    ["fake/enable", "POST"],
    ["fake/setup", "POST"],
    ["fake/status", "GET"],
    ["installations", "GET"],
    ["scopes", "POST"],
    ["slack/oauth/install", "GET"],
  ])(
    "fails closed when a signed-in org member's permanent lookup fails on %s",
    async (action, method) => {
      getSessionMock.mockResolvedValue({
        email: "member@example.test",
        orgId: "fake-org",
      });
      getOrgContextMock.mockRejectedValue(
        Object.assign(new Error("permission denied for table org_members"), {
          code: "42501",
        }),
      );
      const app = createNitroApp();
      await createIntegrationsPlugin({ adapters: [adapter] })(app);
      const response = await dispatch(
        app,
        `/_agent-native/integrations/${action}`,
        method,
      );
      expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
      expect(response.status).toBe(500);
      expect(response.headers.get("retry-after")).toBeNull();
      expect(JSON.stringify(response.body)).not.toContain("org_members");
    },
  );

  it.each([
    ["fake/enable", "POST"],
    ["fake/setup", "POST"],
    ["fake/status", "GET"],
    ["installations", "GET"],
    ["scopes", "POST"],
    ["slack/oauth/install", "GET"],
  ])("preserves definitive org refusal on %s", async (action, method) => {
    getSessionMock.mockResolvedValue({
      email: "member@example.test",
      orgId: "fake-org",
    });
    getOrgContextMock.mockRejectedValue(new ForbiddenError());
    const app = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(app);
    const response = await dispatch(
      app,
      `/_agent-native/integrations/${action}`,
      method,
    );
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
    expect(response.status).toBe(403);
    expect(response.headers.get("retry-after")).toBeNull();
  });

  it.each([
    ["fake/enable", "POST"],
    ["fake/setup", "POST"],
    ["fake/status", "GET"],
    ["installations", "GET"],
    ["scopes", "POST"],
    ["slack/oauth/install", "GET"],
  ])(
    "refuses a forbidden organization scope on %s instead of using Personal",
    async (action, method) => {
      getSessionMock.mockResolvedValue({
        email: "member@example.test",
        orgId: "fake-org",
      });
      getOrgContextMock.mockResolvedValue({ orgId: null, role: null });
      hasForbiddenOrgScopeMock.mockReturnValue(true);
      const app = createNitroApp();
      await createIntegrationsPlugin({ adapters: [adapter] })(app);
      const response = await dispatch(
        app,
        `/_agent-native/integrations/${action}`,
        method,
      );
      expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
      expect(response.status).toBe(403);
    },
  );

  it.each([
    "__AGENT_NATIVE_BACKGROUND_RUNTIME__",
    "__AGENT_NATIVE_INTEGRATION_RECOVERY_RUNTIME__",
  ])(
    "does not start recurring integration jobs in the %s worker",
    async (key) => {
      vi.stubGlobal(key, true);
      const nitroApp = createNitroApp();

      await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

      expect(startPendingTasksRetryJobMock).not.toHaveBeenCalled();
    },
  );

  it("stops recurring integration jobs when Nitro closes", async () => {
    const { resumePgliteClientAccess } = await import("../db/client.js");
    const nitroApp = createNitroApp({ withCloseHook: true });

    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    expect(startPendingTasksRetryJobMock).toHaveBeenCalledOnce();
    expect(startRemoteCommandsRetryJobMock).toHaveBeenCalledOnce();
    expect(startRemotePushDeliveryJobMock).toHaveBeenCalledOnce();

    await nitroApp.hooks.callHook("close");

    expect(stopPendingTasksRetryJobMock).toHaveBeenCalled();
    expect(stopRemoteCommandsRetryJobMock).toHaveBeenCalled();
    expect(stopRemotePushDeliveryJobMock).toHaveBeenCalled();
    expect(stopGoogleDocsPollerMock).not.toHaveBeenCalled();
    resumePgliteClientAccess();
  });

  it("stops the Google Docs poller when Nitro closes but keeps the shared watch", async () => {
    const { resumePgliteClientAccess } = await import("../db/client.js");
    const nitroApp = createNitroApp({ withCloseHook: true });

    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "google-docs", label: "Google Docs" }],
    })(nitroApp);
    await nitroApp.hooks.callHook("close");

    expect(stopGoogleDocsPollerMock).toHaveBeenCalledWith({
      shuttingDown: true,
    });
    resumePgliteClientAccess();
  });

  it("awaits Google Docs poller cleanup on Nitro close before resolving", async () => {
    const { resumePgliteClientAccess } = await import("../db/client.js");
    const nitroApp = createNitroApp({ withCloseHook: true });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const order: string[] = [];
    stopGoogleDocsPollerMock.mockImplementationOnce(async () => {
      order.push("stop-start");
      await gate;
      order.push("stop-done");
    });

    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "google-docs", label: "Google Docs" }],
    })(nitroApp);

    const closing = nitroApp.hooks.callHook("close").then(() => {
      order.push("closed");
    });
    await vi.waitFor(() => {
      expect(order).toContain("stop-start");
    });
    expect(order).not.toContain("closed");

    release();
    await closing;
    expect(order).toEqual(["stop-start", "stop-done", "closed"]);
    resumePgliteClientAccess();
  });

  it("stops the Google Docs poller only once when Nitro closes", async () => {
    const { resumePgliteClientAccess } = await import("../db/client.js");
    const { stopBackgroundJobs } = await import("../server/background-jobs.js");
    // Earlier tests leave their plugins' stops in the shared registry.
    await stopBackgroundJobs();
    stopGoogleDocsPollerMock.mockClear();
    const nitroApp = createNitroApp({ withCloseHook: true });

    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "google-docs", label: "Google Docs" }],
    })(nitroApp);
    await nitroApp.hooks.callHook("close");

    expect(stopGoogleDocsPollerMock).toHaveBeenCalledOnce();
    resumePgliteClientAccess();
  });

  it("requires a session for integration status", async () => {
    getSessionMock.mockResolvedValueOnce(null);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/status",
    );

    expect(result.status).toBe(401);
    expect(result.body).toEqual({ error: "unauthorized" });
  });

  it("advertises webhook URLs under APP_BASE_PATH", async () => {
    process.env.APP_BASE_PATH = "/docs";
    getSessionMock.mockResolvedValueOnce({
      email: "alice+qa@agent-native.test",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/docs/_agent-native/integrations/status",
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual([
      expect.objectContaining({
        platform: "fake",
        webhookUrl:
          "https://app.test/docs/_agent-native/integrations/fake/webhook",
      }),
    ]);
  });

  it("does not mount Slack-named routes when the allow-list drops slack", async () => {
    process.env.AGENT_NATIVE_INTEGRATION_PLATFORMS = "fake";
    resetAppConfigForTests();
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    await expect(
      dispatch(nitroApp, "/_agent-native/integrations/slack/oauth/callback"),
    ).resolves.toMatchObject({
      status: 404,
      body: { error: "Unknown platform: slack" },
    });
    await expect(
      dispatch(nitroApp, "/_agent-native/integrations/slack/manifest"),
    ).resolves.toMatchObject({
      status: 404,
      body: { error: "Unknown platform: slack" },
    });
  });

  it("serves a deployment-qualified Slack Agent View manifest", async () => {
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/manifest",
    );

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      display_information: { name: "Agent-Native" },
      features: {
        app_home: {
          messages_tab_enabled: true,
          messages_tab_read_only_enabled: false,
        },
        agent_view: {
          agent_description: expect.any(String),
        },
      },
      oauth_config: {
        redirect_urls: [
          "https://app.test/_agent-native/integrations/slack/oauth/callback",
        ],
      },
      settings: {
        event_subscriptions: {
          request_url:
            "https://app.test/_agent-native/integrations/slack/webhook",
          bot_events: expect.arrayContaining([
            "app_home_opened",
            "app_context_changed",
            "message.im",
          ]),
        },
        interactivity: {
          request_url:
            "https://app.test/_agent-native/integrations/slack/interactions",
        },
      },
    });
  });

  it("refuses a Slack install from the AUTH_DISABLED identity off loopback", async () => {
    getSessionMock.mockResolvedValue({ email: "dev@local.test" });
    getOrgContextMock.mockResolvedValue({ orgId: null, role: null });
    isLoopbackRequestMock.mockReturnValue(false);
    onTestFinished(() => {
      isLoopbackRequestMock.mockReturnValue(true);
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/oauth/install?return=%2Fmessaging",
    );

    expect(result.status).toBe(403);
    expect(result.body).toMatchObject({
      errorCode: "privileged_operation_refused",
    });
    expect(resolveSecretMock).not.toHaveBeenCalled();
  });

  it.each(["disconnect", "test"])(
    "refuses to %s a Slack installation for the AUTH_DISABLED identity off loopback",
    async (action) => {
      getSessionMock.mockResolvedValue({ email: "dev@local.test" });
      isLoopbackRequestMock.mockReturnValue(false);
      onTestFinished(() => {
        isLoopbackRequestMock.mockReturnValue(true);
      });
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({ adapters: [] })(nitroApp);

      const result = await dispatch(
        nitroApp,
        "/_agent-native/integrations/installations",
        "POST",
        { id: "install-1", action },
      );

      expect(result.status).toBe(403);
      expect(result.body).toMatchObject({
        errorCode: "privileged_operation_refused",
      });
      expect(getOrgContextMock).not.toHaveBeenCalled();
    },
  );

  it("resolves Slack OAuth credentials inside the signed-in request context", async () => {
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
    });
    getOrgContextMock.mockResolvedValue({ orgId: "org-team", role: "owner" });
    const contextResolutionFlags: boolean[] = [];
    let inRequestContext = false;
    runWithRequestContextMock.mockImplementationOnce(
      async (_ctx: unknown, fn: () => unknown) => {
        inRequestContext = true;
        try {
          return await fn();
        } finally {
          inRequestContext = false;
        }
      },
    );
    resolveSecretMock.mockImplementation((key: string) => {
      contextResolutionFlags.push(inRequestContext);
      return `configured-${key}`;
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/oauth/install?return=%2Fmessaging",
    );

    expect(result.status).toBe(200);
    expect(resolveSecretMock).toHaveBeenCalledWith("SLACK_CLIENT_ID");
    expect(resolveSecretMock).toHaveBeenCalledWith("SLACK_CLIENT_SECRET");
    expect(resolveSecretMock).toHaveBeenCalledWith("SLACK_SIGNING_SECRET");
    expect(contextResolutionFlags).toEqual([true, true, true]);
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      {
        userEmail: "alice+qa@agent-native.test",
        orgId: "org-team",
      },
      expect.any(Function),
    );
  });

  describe("with a verified Personal scope", () => {
    beforeEach(() => {
      getSessionMock.mockResolvedValue({
        email: "alice+qa@agent-native.test",
        orgId: "org-stale",
      });
      getOrgContextMock.mockResolvedValue({ orgId: null, role: null });
      resolveOrgScopeForEmailMock.mockResolvedValue({
        status: "unknown",
        cause: Object.assign(new Error("permission denied"), {
          code: "42501",
        }),
      });
    });

    it("starts a Slack install without looking the scope up again", async () => {
      resolveSecretMock.mockImplementation(
        (key: string) => `configured-${key}`,
      );
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

      const result = await dispatch(
        nitroApp,
        "/_agent-native/integrations/slack/oauth/install?return=%2Fmessaging",
      );

      expect(result.status).toBe(200);
      expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
      expect(runWithRequestContextMock).toHaveBeenCalledWith(
        { userEmail: "alice+qa@agent-native.test", orgScope: "personal" },
        expect.any(Function),
      );
    });

    it("finishes a Slack callback without looking the scope up again", async () => {
      const state = encodeOAuthState({
        redirectUri:
          "https://app.test/_agent-native/integrations/slack/oauth/callback",
        owner: "alice+qa@agent-native.test",
        app: "agent-native:slack",
        addAccount: true,
        returnUrl: "/messaging",
      });
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

      await dispatch(
        nitroApp,
        `/_agent-native/integrations/slack/oauth/callback?code=fake-code&state=${encodeURIComponent(state)}`,
      );

      expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
      expect(runWithRequestContextMock).toHaveBeenCalledWith(
        { userEmail: "alice+qa@agent-native.test", orgScope: "personal" },
        expect.any(Function),
      );
    });
  });

  it("keeps the bot install redirect on bot scopes", async () => {
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
      authUserId: "auth-user-alice",
    });
    resolveSecretMock.mockImplementation((key: string) => `configured-${key}`);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/oauth/install",
    );
    const authorize = new URL(slackRedirectHref(result));
    expect(authorize.searchParams.get("scope")).toContain("chat:write");
    expect(authorize.searchParams.has("user_scope")).toBe(false);
  });

  it("refuses a user-only Slack install when no internal workspace allow-list is configured", async () => {
    vi.stubEnv("SLACK_INTERNAL_TEAM_IDS", "");
    vi.stubEnv("SLACK_USER_INSTALL_BOOTSTRAP", undefined);
    resetAppConfigForTests();
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
      authUserId: "auth-user-alice",
    });
    resolveSecretMock.mockImplementation((key: string) => `configured-${key}`);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/oauth/install?mode=user&return=%2Fmessaging",
    );

    expect(result.status).toBe(403);
    expect(result.body).toEqual({
      error: "Slack user authorization is not enabled for this deployment.",
    });
  });

  it("refuses a user-only Slack install without an account identity", async () => {
    vi.stubEnv("SLACK_INTERNAL_TEAM_IDS", "T0INTERNAL1");
    resetAppConfigForTests();
    getSessionMock.mockResolvedValue({ email: "alice+qa@agent-native.test" });
    resolveSecretMock.mockImplementation((key: string) => `configured-${key}`);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/oauth/install?mode=user",
    );

    expect(result.status).toBe(403);
    expect(result.body).toEqual({
      error: "Slack user authorization needs a signed-in account identity.",
    });
  });

  it("starts a user-only Slack install for an allow-listed deployment", async () => {
    vi.stubEnv("SLACK_INTERNAL_TEAM_IDS", "T0INTERNAL1");
    resetAppConfigForTests();
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
      authUserId: "auth-user-alice",
    });
    getOrgContextMock.mockResolvedValue({ orgId: null, role: null });
    resolveSecretMock.mockImplementation((key: string) => `configured-${key}`);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/oauth/install?mode=user",
    );

    const authorize = new URL(slackRedirectHref(result));
    expect(authorize.origin + authorize.pathname).toBe(
      "https://slack.com/oauth/v2/authorize",
    );
    // User-only: user_scope present, bot scope absent.
    expect(authorize.searchParams.has("scope")).toBe(false);
    expect(authorize.searchParams.get("user_scope")).toContain("channels:read");
    expect(authorize.searchParams.get("user_scope")).not.toContain(
      "chat:write",
    );
    // One pinned workspace is requested explicitly so the provider does not
    // show a workspace picker first.
    expect(authorize.searchParams.get("team")).toBe("T0INTERNAL1");
    const state = decodeOAuthState(
      authorize.searchParams.get("state") ?? undefined,
      "https://app.test/_agent-native/integrations/slack/oauth/callback",
    );
    expect(state).toMatchObject({ ok: true, app: "agent-native:slack:user" });
  });

  it("lets a non-admin org member start a user-only Slack install without a signing secret", async () => {
    vi.stubEnv("SLACK_INTERNAL_TEAM_IDS", "T0INTERNAL1");
    resetAppConfigForTests();
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
      authUserId: "auth-user-alice",
    });
    getOrgContextMock.mockResolvedValue({ orgId: "org-team", role: "member" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "SLACK_SIGNING_SECRET" ? undefined : `configured-${key}`,
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/oauth/install?mode=user",
    );

    const authorize = new URL(slackRedirectHref(result));
    expect(authorize.origin + authorize.pathname).toBe(
      "https://slack.com/oauth/v2/authorize",
    );
    const state = decodeOAuthState(
      authorize.searchParams.get("state") ?? undefined,
      "https://app.test/_agent-native/integrations/slack/oauth/callback",
    );
    expect(state).toMatchObject({
      ok: true,
      flowId: "principal:auth-user-alice",
    });
  });

  it("refuses a user-only Slack callback started by a different account", async () => {
    vi.stubEnv("SLACK_INTERNAL_TEAM_IDS", "T0INTERNAL1");
    resetAppConfigForTests();
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
      authUserId: "auth-user-mallory",
    });
    getOrgContextMock.mockResolvedValue({ orgId: null, role: null });
    resolveSecretMock.mockImplementation((key: string) => `configured-${key}`);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const state = encodeOAuthState({
      redirectUri:
        "https://app.test/_agent-native/integrations/slack/oauth/callback",
      owner: "alice+qa@agent-native.test",
      app: "agent-native:slack:user",
      addAccount: true,
      returnUrl: "/messaging",
      flowId: "principal:auth-user-alice",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    await dispatch(
      nitroApp,
      `/_agent-native/integrations/slack/oauth/callback?code=fake-code&state=${encodeURIComponent(state)}`,
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(installSlackUserGrantMock).not.toHaveBeenCalled();
  });

  it("stores a user-only Slack callback as a personal grant, never a bot installation", async () => {
    vi.stubEnv("SLACK_INTERNAL_TEAM_IDS", "T0INTERNAL1");
    resetAppConfigForTests();
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
      authUserId: "auth-user-alice",
    });
    getOrgContextMock.mockResolvedValue({ orgId: null, role: null });
    resolveSecretMock.mockImplementation((key: string) => `configured-${key}`);
    installSlackUserGrantMock.mockResolvedValue({
      grantId: "uig_synthetic",
      teamId: "T0INTERNAL1",
      externalUserId: "U0ALICE",
      scopes: ["channels:read"],
    });
    const seenTokens: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "https://slack.com/api/oauth.v2.access") {
          return new Response(
            JSON.stringify({
              ok: true,
              app_id: "A0SYNTHETIC",
              team: { id: "T0INTERNAL1", name: "Synthetic Workspace" },
              authed_user: {
                id: "U0ALICE",
                access_token: "synthetic-user-token",
                token_type: "user",
                scope: "channels:read",
              },
            }),
            { status: 200 },
          );
        }
        seenTokens.push(new Headers(init?.headers).get("authorization") ?? "");
        return new Response(
          JSON.stringify({
            ok: true,
            team_id: "T0INTERNAL1",
            user_id: "U0ALICE",
          }),
          { status: 200 },
        );
      }),
    );
    const state = encodeOAuthState({
      redirectUri:
        "https://app.test/_agent-native/integrations/slack/oauth/callback",
      owner: "alice+qa@agent-native.test",
      app: "agent-native:slack:user",
      addAccount: true,
      returnUrl: "/messaging",
      flowId: "principal:auth-user-alice",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    await dispatch(
      nitroApp,
      `/_agent-native/integrations/slack/oauth/callback?code=fake-code&state=${encodeURIComponent(state)}`,
    );

    expect(seenTokens).toEqual(["Bearer synthetic-user-token"]);
    expect(installSlackUserGrantMock).toHaveBeenCalledTimes(1);
    expect(installSlackUserGrantMock.mock.calls[0]?.[0]).toMatchObject({
      allowlist: ["T0INTERNAL1"],
      bootstrap: false,
    });
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "alice+qa@agent-native.test",
        authUserId: "auth-user-alice",
      }),
      expect.any(Function),
    );
  });

  it("refuses a Slack workspace install over a configuration another organization owns", async () => {
    getSessionMock.mockResolvedValue({ email: "second-owner@example.test" });
    getOrgContextMock.mockResolvedValue({
      orgId: "org-second",
      role: "owner",
    });
    getIntegrationConfigMock.mockResolvedValue({
      configData: {
        enabled: true,
        managedOAuth: true,
        ownerOrgId: "org-first",
      },
      owner: "first-admin@example.test",
    } as never);
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-first",
    });
    readOrgMemberRoleMock.mockResolvedValue(null);
    resolveSecretMock.mockImplementation((key: string) => `configured-${key}`);
    const fetchMock = vi.fn(async () => new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    const state = encodeOAuthState({
      redirectUri:
        "https://app.test/_agent-native/integrations/slack/oauth/callback",
      owner: "second-owner@example.test",
      orgId: "org-second",
      app: "agent-native:slack",
      addAccount: true,
      returnUrl: "/messaging",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      `/_agent-native/integrations/slack/oauth/callback?code=fake-code&state=${encodeURIComponent(state)}`,
    );

    expect(result.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
  });

  it("runs integration status checks in the signed-in request context", async () => {
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
    });
    getOrgContextMock.mockResolvedValue({ orgId: "org-team", role: "admin" });
    const getStatus = vi.fn(async () => ({
      platform: "fake",
      label: "Fake",
      enabled: false,
      configured: true,
    }));
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, getStatus }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/status",
    );

    expect(result.status).toBe(200);
    expect(getStatus).toHaveBeenCalledTimes(1);
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      {
        userEmail: "alice+qa@agent-native.test",
        orgId: "org-team",
      },
      expect.any(Function),
    );
  });

  it("keeps a Personal lookup from restoring the session's organization", async () => {
    getSessionMock.mockResolvedValue({
      email: "alice+qa@agent-native.test",
      orgId: "org-stale",
    });
    getOrgContextMock.mockResolvedValue({ orgId: null, role: null });
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "unknown",
      cause: Object.assign(new Error("permission denied"), { code: "42501" }),
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/status",
    );

    expect(result.status).toBe(200);
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
    expect(runWithRequestContextMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ orgId: "org-stale" }),
      expect.any(Function),
    );
  });

  it("does not hand a channel another organization configured to the owner of a different organization", async () => {
    getSessionMock.mockResolvedValue({ email: "second-owner@example.test" });
    getOrgContextMock.mockResolvedValue({
      orgId: "org-second",
      role: "owner",
    });
    getIntegrationConfigMock.mockResolvedValue({
      configData: { enabled: true, ownerOrgId: "org-first" },
      owner: "first-admin@example.test",
    } as never);
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-first",
    });
    readOrgMemberRoleMock.mockResolvedValue(null);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    for (const action of ["enable", "disable"]) {
      const result = await dispatch(
        nitroApp,
        `/_agent-native/integrations/fake/${action}`,
        "POST",
      );
      expect(result.status).toBe(403);
    }
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
    expect(readOrgMemberRoleMock).toHaveBeenCalledWith(
      "org-first",
      "second-owner@example.test",
    );

    readOrgMemberRoleMock.mockResolvedValue("admin");
    const sameOrg = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/disable",
      "POST",
    );
    expect(sameOrg.status).toBe(200);
    expect(saveIntegrationConfigMock).toHaveBeenCalledWith(
      "fake",
      { enabled: false, ownerOrgId: "org-first" },
      "default",
      "second-owner@example.test",
    );
  });

  it("lets a deployment admin take over a channel recorded for another organization", async () => {
    getSessionMock.mockResolvedValue({ email: "deploy-admin@example.test" });
    getOrgContextMock.mockResolvedValue({
      orgId: "org-second",
      role: "owner",
    });
    canManageDeploymentWithoutOrgMock.mockImplementation(() => true);
    getIntegrationConfigMock.mockResolvedValue({
      configData: { enabled: true, ownerOrgId: "org-first" },
      owner: "first-admin@example.test",
    } as never);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/disable",
      "POST",
    );

    expect(result.status).toBe(200);
    expect(saveIntegrationConfigMock).toHaveBeenCalledTimes(1);
    expect(saveIntegrationConfigMock.mock.calls[0]?.[1]).not.toMatchObject({
      ownerOrgId: "org-first",
    });
  });

  it("still refuses a non-admin of another organization on a recorded channel", async () => {
    getSessionMock.mockResolvedValue({ email: "other-admin@example.test" });
    getOrgContextMock.mockResolvedValue({ orgId: "org-second", role: "owner" });
    getIntegrationConfigMock.mockResolvedValue({
      configData: { enabled: true, ownerOrgId: "org-first" },
      owner: "first-admin@example.test",
    } as never);
    readOrgMemberRoleMock.mockImplementation(async (orgId: string) =>
      orgId === "org-second" ? "owner" : null,
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/disable",
      "POST",
    );

    expect(result.status).toBe(403);
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
  });

  it("keeps a channel with the organization that configured it after its owner switches organizations", async () => {
    getSessionMock.mockResolvedValue({ email: "second-admin@example.test" });
    getOrgContextMock.mockResolvedValue({
      orgId: "org-second",
      role: "owner",
    });
    getIntegrationConfigMock.mockResolvedValue({
      configData: { enabled: true, ownerOrgId: "org-first" },
      owner: "first-admin@example.test",
    } as never);
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-second",
    });
    readOrgMemberRoleMock.mockImplementation(async (orgId: string) =>
      orgId === "org-second" ? "admin" : null,
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/disable",
      "POST",
    );

    expect(result.status).toBe(403);
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
    expect(readOrgMemberRoleMock).toHaveBeenCalledWith(
      "org-first",
      "second-admin@example.test",
    );
  });

  describe("an unowned bot set by environment variables", () => {
    const telegram = { ...adapter, platform: "telegram", label: "Telegram" };
    const telegramKeys = ["TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET"];
    const savedKeys = new Map<string, string | undefined>();

    beforeEach(() => {
      for (const key of telegramKeys) {
        savedKeys.set(key, process.env[key]);
        delete process.env[key];
      }
      process.env.TELEGRAM_BOT_TOKEN = "fake-telegram-bot-token";
      getSessionMock.mockResolvedValue({ email: "org-admin@example.test" });
      getOrgContextMock.mockResolvedValue({ orgId: "org-b", role: "owner" });
      readOrgMemberRoleMock.mockResolvedValue("owner");
      resolveOrgScopeForEmailMock.mockResolvedValue({
        status: "organization",
        orgId: "org-b",
      });
    });

    afterEach(() => {
      for (const [key, value] of savedKeys) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });

    it.each(["enable", "disable"])(
      "cannot be claimed by an organization admin who can %s channels",
      async (action) => {
        const nitroApp = createNitroApp();
        await createIntegrationsPlugin({ adapters: [telegram] })(nitroApp);

        const result = await dispatch(
          nitroApp,
          `/_agent-native/integrations/telegram/${action}`,
          "POST",
        );

        expect(result.status).toBe(403);
        expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
        expect(canManageDeploymentWithoutOrgMock).toHaveBeenCalledWith(
          "org-admin@example.test",
        );
      },
    );

    it("can be claimed by a deployment admin", async () => {
      canManageDeploymentWithoutOrgMock.mockReturnValue(true);
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({ adapters: [telegram] })(nitroApp);

      const result = await dispatch(
        nitroApp,
        "/_agent-native/integrations/telegram/enable",
        "POST",
      );

      expect(result.status).toBe(200);
      expect(saveIntegrationConfigMock).toHaveBeenCalledWith(
        "telegram",
        { enabled: true, ownerOrgId: "org-b" },
        "default",
        "org-admin@example.test",
      );
    });

    it("can still be claimed by an organization admin when no bot is set in the environment", async () => {
      delete process.env.TELEGRAM_BOT_TOKEN;
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({ adapters: [telegram] })(nitroApp);

      const result = await dispatch(
        nitroApp,
        "/_agent-native/integrations/telegram/enable",
        "POST",
      );

      expect(result.status).toBe(200);
      expect(saveIntegrationConfigMock).toHaveBeenCalledWith(
        "telegram",
        { enabled: true, ownerOrgId: "org-b" },
        "default",
        "org-admin@example.test",
      );
    });
  });

  it("needs a current admin of the recorded organization, even for the previous owner", async () => {
    getSessionMock.mockResolvedValue({ email: "first-admin@example.test" });
    getOrgContextMock.mockResolvedValue({ orgId: "org-second", role: "owner" });
    getIntegrationConfigMock.mockResolvedValue({
      configData: { enabled: true, ownerOrgId: "org-first" },
      owner: "first-admin@example.test",
    } as never);
    readOrgMemberRoleMock.mockImplementation(async (orgId: string) =>
      orgId === "org-second" ? "owner" : null,
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/disable",
      "POST",
    );

    expect(result.status).toBe(403);
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
  });

  it("keeps the recorded organization when an admin of it toggles the channel from another organization", async () => {
    getSessionMock.mockResolvedValue({ email: "shared-admin@example.test" });
    getOrgContextMock.mockResolvedValue({ orgId: "org-second", role: "owner" });
    getIntegrationConfigMock.mockResolvedValue({
      configData: { enabled: true, ownerOrgId: "org-first" },
      owner: "first-admin@example.test",
    } as never);
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-second",
    });
    readOrgMemberRoleMock.mockResolvedValue("admin");
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/disable",
      "POST",
    );

    expect(result.status).toBe(200);
    expect(saveIntegrationConfigMock).toHaveBeenCalledWith(
      "fake",
      { enabled: false, ownerOrgId: "org-first" },
      "default",
      "shared-admin@example.test",
    );
  });

  it("keeps a channel recorded without an organization out of the actor's organization", async () => {
    getSessionMock.mockResolvedValue({ email: "solo-owner@example.test" });
    getIntegrationConfigMock.mockResolvedValue({
      configData: { enabled: true, ownerOrgId: null },
      owner: "solo-owner@example.test",
    } as never);
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-later",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/disable",
      "POST",
    );

    expect(result.status).toBe(200);
    expect(saveIntegrationConfigMock).toHaveBeenCalledWith(
      "fake",
      { enabled: false, ownerOrgId: null },
      "default",
      "solo-owner@example.test",
    );
  });

  it("refuses a Slack workspace install into an organization other than the one recorded on the channel", async () => {
    getSessionMock.mockResolvedValue({ email: "shared-admin@example.test" });
    getOrgContextMock.mockResolvedValue({ orgId: "org-second", role: "owner" });
    getIntegrationConfigMock.mockResolvedValue({
      configData: {
        enabled: true,
        managedOAuth: true,
        ownerOrgId: "org-first",
      },
      owner: "first-admin@example.test",
    } as never);
    readOrgMemberRoleMock.mockResolvedValue("admin");
    resolveSecretMock.mockImplementation((key: string) => `configured-${key}`);
    const fetchMock = vi.fn(async () => new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    const state = encodeOAuthState({
      redirectUri:
        "https://app.test/_agent-native/integrations/slack/oauth/callback",
      owner: "shared-admin@example.test",
      orgId: "org-second",
      app: "agent-native:slack",
      addAccount: true,
      returnUrl: "/messaging",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      `/_agent-native/integrations/slack/oauth/callback?code=fake-code&state=${encodeURIComponent(state)}`,
    );

    expect(result.status).toBe(409);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
  });

  it("requires a session before mutating integration config", async () => {
    getSessionMock.mockResolvedValueOnce(null);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/enable",
      "POST",
    );

    expect(result.status).toBe(401);
    expect(result.body).toEqual({ error: "unauthorized" });
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
  });

  it("stops and restarts the Google Docs poller when toggling the integration", async () => {
    getSessionMock.mockResolvedValue({ email: "owner@example.test" });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "google-docs", label: "Google Docs" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/google-docs/disable",
      "POST",
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      ok: true,
      platform: "google-docs",
      enabled: false,
    });
    expect(saveIntegrationConfigMock).toHaveBeenCalledWith(
      "google-docs",
      { enabled: false, ownerOrgId: "org-owner" },
      "default",
      "owner@example.test",
    );
    expect(stopGoogleDocsPollerMock).toHaveBeenCalledTimes(1);

    const enableResult = await dispatch(
      nitroApp,
      "/_agent-native/integrations/google-docs/enable",
      "POST",
    );

    expect(enableResult.status).toBe(200);
    expect(enableResult.body).toEqual({
      ok: true,
      platform: "google-docs",
      enabled: true,
    });
    expect(startGoogleDocsPollerMock).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: "owner@example.test",
        webhookUrl:
          "https://app.test/_agent-native/integrations/google-docs/webhook",
      }),
    );
  });

  it("keeps a queued personal task in personal request scope", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(1);
    task.id = "personal-task";
    task.ownerEmail = "personal+qa@example.test";
    task.orgId = null;
    claimPendingTaskMock.mockResolvedValueOnce(task);
    processIntegrationTaskMock.mockResolvedValueOnce(undefined);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(200);
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      {
        userEmail: task.ownerEmail,
        orgScope: "personal",
        isIntegrationCaller: true,
      },
      expect.any(Function),
    );
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
  });

  it("serializes concurrent Google Docs enable and disable transitions", async () => {
    getSessionMock.mockResolvedValue({ email: "owner@example.test" });
    let resolveStart!: () => void;
    const startPending = new Promise<void>((resolve) => {
      resolveStart = resolve;
    });
    startGoogleDocsPollerMock.mockReturnValueOnce(startPending);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "google-docs", label: "Google Docs" }],
    })(nitroApp);

    const enablePromise = dispatch(
      nitroApp,
      "/_agent-native/integrations/google-docs/enable",
      "POST",
    );
    await vi.waitFor(() =>
      expect(startGoogleDocsPollerMock).toHaveBeenCalledTimes(1),
    );

    const disablePromise = dispatch(
      nitroApp,
      "/_agent-native/integrations/google-docs/disable",
      "POST",
    );
    await vi.waitFor(() =>
      expect(saveIntegrationConfigMock).toHaveBeenCalledWith(
        "google-docs",
        { enabled: false, ownerOrgId: "org-owner" },
        "default",
        "owner@example.test",
      ),
    );
    expect(stopGoogleDocsPollerMock).not.toHaveBeenCalled();

    resolveStart();
    await expect(enablePromise).resolves.toMatchObject({ status: 200 });
    await expect(disablePromise).resolves.toMatchObject({ status: 200 });
    expect(stopGoogleDocsPollerMock).toHaveBeenCalledTimes(1);
  });

  it("registers the Telegram webhook and returns the provider result", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body))).toEqual({
        url: "https://app.test/_agent-native/integrations/telegram/webhook",
        secret_token: "telegram-webhook-secret-example",
      });
      return new Response(
        JSON.stringify({
          ok: true,
          result: { url: "https://app.test/webhook" },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      ok: true,
      platform: "telegram",
      webhookUrl:
        "https://app.test/_agent-native/integrations/telegram/webhook",
      result: { ok: true },
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("surfaces Telegram setWebhook failures instead of reporting success", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              ok: false,
              description: "Bad Request: webhook URL is invalid",
            }),
            { status: 200 },
          ),
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(422);
    expect(result.body).toEqual({
      error: "Telegram setWebhook failed: Bad Request: webhook URL is invalid",
    });
  });

  it("surfaces upstream Telegram setWebhook 5xx outages as dependency failures with 424", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("upstream gateway failure", {
            status: 502,
            headers: { "Content-Type": "text/html" },
          }),
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(424);
    expect(result.body).toEqual({
      error: "Telegram setWebhook failed: HTTP 502",
      upstreamStatus: 502,
    });
  });

  it("surfaces network failures reaching Telegram as dependency errors with 424", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("fetch failed: connect ECONNREFUSED");
      }),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(424);
    expect(result.body).toEqual({
      error: "Telegram setWebhook request failed",
    });
  });

  it("surfaces non-JSON responses from Telegram as dependency failures with 424", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("<html><body>Service Unavailable</body></html>", {
            status: 200,
            headers: { "Content-Type": "text/html" },
          }),
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(424);
    expect(result.body).toEqual({
      error: "Telegram setWebhook failed: invalid response",
      upstreamStatus: 200,
    });
  });

  it("surfaces malformed JSON HTTP 200 responses from Telegram as dependency failures with 424", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ unexpected: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(424);
    expect(result.body).toEqual({
      error: "Telegram setWebhook failed: invalid response",
      upstreamStatus: 200,
    });
  });

  it("preserves Telegram parameters.retry_after in retryAfterSeconds and Retry-After header for Telegram 429", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              ok: false,
              description: "Too Many Requests: retry after 500",
              error_code: 429,
              parameters: { retry_after: 500 },
            }),
            {
              status: 429,
              headers: { "Content-Type": "application/json" },
            },
          ),
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(429);
    expect(result.headers.get("retry-after")).toBe("500");
    expect(result.body).toEqual({
      error: "Telegram setWebhook failed: Too Many Requests: retry after 500",
      upstreamStatus: 429,
      retryAfterSeconds: 500,
    });
  });

  it("surfaces Telegram 429 rate limits as retryable 429 responses with upstreamStatus, retryAfterSeconds, and Retry-After header", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              ok: false,
              description: "Too Many Requests: retry after 30",
              error_code: 429,
              parameters: { retry_after: 30 },
            }),
            {
              status: 429,
              headers: { "Content-Type": "application/json" },
            },
          ),
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(429);
    expect(result.headers.get("retry-after")).toBe("30");
    expect(result.body).toEqual({
      error: "Telegram setWebhook failed: Too Many Requests: retry after 30",
      upstreamStatus: 429,
      retryAfterSeconds: 30,
    });
  });

  it("surfaces upstream Telegram 408 request timeouts as dependency failures with 424", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "telegram-webhook-secret-example"
          : null,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("Request Timeout", {
            status: 408,
            headers: { "Content-Type": "text/plain" },
          }),
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(424);
    expect(result.body).toEqual({
      error: "Telegram setWebhook failed: HTTP 408",
      upstreamStatus: 408,
    });
  });

  it("rejects Telegram webhook setup when TELEGRAM_WEBHOOK_SECRET contains invalid characters", async () => {
    getSessionMock.mockResolvedValueOnce({ email: "owner@example.test" });
    resolveSecretMock.mockImplementation((key: string) =>
      key === "TELEGRAM_BOT_TOKEN"
        ? "telegram-bot-token-example"
        : key === "TELEGRAM_WEBHOOK_SECRET"
          ? "invalid<secret>,"
          : null,
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, platform: "telegram", label: "Telegram" }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/telegram/setup",
      "POST",
    );

    expect(result.status).toBe(400);
    expect(result.body).toEqual({
      error:
        "TELEGRAM_WEBHOOK_SECRET must be 1–256 characters and contain only letters, digits, '_' and '-'.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers POST platform verification challenges before requiring enablement", async () => {
    const challengeAdapter: PlatformAdapter = {
      ...adapter,
      handleVerification: async () => ({
        handled: true,
        response: { challenge: "qa-challenge" },
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [challengeAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { type: "url_verification" },
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ challenge: "qa-challenge" });
  });

  it("answers GET platform verification challenges before POST signature checks or enablement", async () => {
    const verifyWebhook = vi.fn(async () => false);
    const challengeAdapter: PlatformAdapter = {
      ...adapter,
      verifyWebhook,
      handleVerification: async () => ({
        handled: true,
        response: { challenge: "qa-challenge" },
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [challengeAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "GET",
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ challenge: "qa-challenge" });
    expect(verifyWebhook).not.toHaveBeenCalled();
  });

  it("rejects an invalid GET platform verification challenge with 403", async () => {
    const challengeAdapter: PlatformAdapter = {
      ...adapter,
      handleVerification: async () => ({ handled: false }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [challengeAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "GET",
    );

    expect(result.status).toBe(403);
    expect(result.body).toEqual({
      error: "Invalid webhook verification challenge",
    });
  });

  it("authenticates Google Drive push notifications with channel headers", async () => {
    process.env.NODE_ENV = "production";
    const googleDocsAdapter: PlatformAdapter = {
      ...adapter,
      platform: "google-docs",
      label: "Google Docs",
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [googleDocsAdapter] })(nitroApp);

    verifyGoogleDocsPushNotificationMock.mockResolvedValueOnce(false);
    const rejected = await dispatch(
      nitroApp,
      "/_agent-native/integrations/google-docs/webhook",
      "POST",
      undefined,
      {
        "x-goog-channel-id": "channel-1",
        "x-goog-channel-token": "token-1",
        "x-goog-resource-id": "resource-1",
      },
    );
    expect(rejected.status).toBe(401);
    expect(handlePushNotificationMock).not.toHaveBeenCalled();

    verifyGoogleDocsPushNotificationMock.mockResolvedValueOnce(true);
    const accepted = await dispatch(
      nitroApp,
      "/_agent-native/integrations/google-docs/webhook",
      "POST",
      undefined,
      {
        "x-goog-channel-id": "channel-1",
        "x-goog-channel-token": "token-1",
        "x-goog-resource-id": "resource-1",
      },
    );
    expect(accepted.status).toBe(404);
    expect(accepted.body).toEqual({
      ok: false,
      error: "Integration google-docs is not enabled",
    });
    expect(handlePushNotificationMock).not.toHaveBeenCalled();

    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    const enabled = await dispatch(
      nitroApp,
      "/_agent-native/integrations/google-docs/webhook",
      "POST",
      undefined,
      {
        "x-goog-channel-id": "channel-1",
        "x-goog-channel-token": "token-1",
        "x-goog-resource-id": "resource-1",
      },
    );
    expect(enabled.status).toBe(200);
    expect(enabled.body).toBe("ok");
    expect(verifyGoogleDocsPushNotificationMock).toHaveBeenLastCalledWith({
      channelId: "channel-1",
      channelToken: "token-1",
      resourceId: "resource-1",
    });
    expect(handlePushNotificationMock).toHaveBeenCalledTimes(1);
  });

  it("refuses unsigned task processing in production when A2A_SECRET is missing", async () => {
    delete process.env.A2A_SECRET;
    process.env.NODE_ENV = "production";
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: "task-prod-auth" },
    );

    expect(result.status).toBe(503);
    expect(result.body).toEqual({
      error:
        "A2A_SECRET not configured — internal token signing is required to process integration tasks outside local development.",
    });
  });

  it.each([
    ["process-task", { taskId: "task-remote" }, "integration tasks"],
    [
      "process-a2a-continuation",
      { continuationId: "continuation-remote" },
      "A2A continuations",
    ],
  ])(
    "refuses an unsigned %s request that is not local in development",
    async (route, body, subject) => {
      delete process.env.A2A_SECRET;
      process.env.NODE_ENV = "development";
      isLoopbackRequestMock.mockReturnValueOnce(false);
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

      const result = await dispatch(
        nitroApp,
        `/_agent-native/integrations/${route}`,
        "POST",
        body,
      );

      expect(result.status).toBe(503);
      expect(result.body).toEqual({
        error: `A2A_SECRET not configured — internal token signing is required to process ${subject} outside local development.`,
      });
      expect(isLoopbackRequestMock).toHaveBeenCalled();
    },
  );

  it("rejects unsigned durable recovery sweeps", async () => {
    process.env.A2A_SECRET = "test-secret";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/retry-stuck-tasks",
      "POST",
      { taskId: "integration-pending-tasks-sweep" },
    );

    expect(result.status).toBe(401);
    expect(retryStuckPendingTasksMock).not.toHaveBeenCalled();
  });

  it("runs a bounded durable-only sweep with a valid internal token", async () => {
    clearDeploymentUrlEnv();
    process.env.A2A_SECRET = "test-secret";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    retryStuckPendingTasksMock.mockResolvedValueOnce({
      selected: 0,
      dispatched: 0,
      markedFailed: 0,
      skipped: 0,
      dispatchFailed: 0,
    });
    const subject = "integration-pending-tasks-sweep";
    const timestamp = Date.now();
    const signature = createHmac("sha256", process.env.A2A_SECRET)
      .update(`${subject}:${timestamp}`)
      .digest("hex");
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/retry-stuck-tasks",
      "POST",
      { taskId: subject },
      { authorization: `Bearer ${timestamp}.${signature}` },
    );

    expect(result.status).toBe(200);
    expect(retryStuckPendingTasksMock).toHaveBeenCalledWith({
      webhookBaseUrl: "https://app.test",
      limit: 20,
    });
    expect(recoverDueIntegrationCampaignsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        webhookBaseUrl: "https://app.test",
        limit: 20,
      }),
    );
    expect(recoverDueA2AContinuationsMock).toHaveBeenCalledWith({
      webhookBaseUrl: "https://app.test",
      limit: 10,
    });
  });

  it("dispatches recovered work to the deployment URL, not the sweep request host", async () => {
    // Scheduled recovery functions rebuild the sweep request without a Host
    // header; its host is not where this deployment answers.
    clearDeploymentUrlEnv();
    vi.stubEnv("URL", "https://deploy.example");
    process.env.A2A_SECRET = "test-secret";
    process.env.APP_BASE_PATH = "/dispatch";
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/retry-stuck-tasks",
      "POST",
      { taskId: "integration-pending-tasks-sweep" },
      {
        ...signedTaskHeaders("integration-pending-tasks-sweep"),
        host: "localhost:3000",
        "x-forwarded-proto": "http",
      },
    );

    expect(result.status).toBe(200);
    const expected = "https://deploy.example/dispatch";
    expect(retryStuckPendingTasksMock).toHaveBeenCalledWith({
      webhookBaseUrl: expected,
      limit: 20,
    });
    expect(recoverDueIntegrationCampaignsMock).toHaveBeenCalledWith(
      expect.objectContaining({ webhookBaseUrl: expected }),
    );
    expect(recoverDueA2AContinuationsMock).toHaveBeenCalledWith({
      webhookBaseUrl: expected,
      limit: 10,
    });
  });

  it("records the durable lease as part of the background worker claim", async () => {
    process.env.NODE_ENV = "development";
    claimPendingTaskMock.mockResolvedValueOnce(null);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: "background-task", __agentNativeProcessor: "integration" },
    );

    expect(claimPendingTaskMock).toHaveBeenCalledWith("background-task", {
      dispatchOutcome: "background-acknowledged",
    });
  });

  it("keeps webhook deliveries retryable while their automation is active", async () => {
    process.env.NODE_ENV = "development";
    const task = {
      id: "automation-webhook-task",
      platform: "automation-webhook",
      externalThreadId: "owner+qa@example.com:jobs/webhook.md",
      payload: JSON.stringify({
        kind: "automation-webhook",
        automationId: "automation-1",
        owner: "owner+qa@example.com",
        path: "jobs/webhook.md",
        eventId: "event-1",
        payload: { ok: true },
      }),
      ownerEmail: "owner+qa@example.com",
      orgId: null,
      status: "processing",
      attempts: 3,
      errorMessage: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,
    };
    claimPendingTaskMock.mockResolvedValueOnce(task);
    dispatchAutomationWebhookTaskMock.mockResolvedValueOnce("retry");
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(202);
    expect(result.body).toEqual({
      ok: true,
      taskId: task.id,
      retrying: "automation-active",
    });
    expect(markTaskRetryableMock).toHaveBeenCalledWith(
      task.id,
      "Automation is already running.",
      { resetAttempts: true },
    );
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it.each([
    { attempts: 2, retryable: true },
    { attempts: 3, retryable: false },
  ])(
    "counts webhook automation failures against the task retry limit on attempt $attempts",
    async ({ attempts, retryable }) => {
      process.env.NODE_ENV = "development";
      const task = {
        id: "automation-webhook-failed-task",
        platform: "automation-webhook",
        externalThreadId: "owner+qa@example.com:jobs/webhook.md",
        payload: JSON.stringify({
          kind: "automation-webhook",
          automationId: "automation-1",
          owner: "owner+qa@example.com",
          path: "jobs/webhook.md",
          eventId: "event-1",
          payload: { ok: true },
        }),
        ownerEmail: "owner+qa@example.com",
        orgId: null,
        status: "processing",
        attempts,
        errorMessage: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        completedAt: null,
      };
      claimPendingTaskMock.mockResolvedValueOnce(task);
      dispatchAutomationWebhookTaskMock.mockRejectedValueOnce(
        new Error("temporary agent failure"),
      );
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

      const result = await dispatch(
        nitroApp,
        "/_agent-native/integrations/process-task",
        "POST",
        { taskId: task.id },
      );

      expect(result.status).toBe(500);
      if (retryable) {
        expect(markTaskRetryableMock).toHaveBeenCalledWith(
          task.id,
          "temporary agent failure",
        );
        expect(markTaskRetryableMock.mock.calls[0]).toHaveLength(2);
        expect(markTaskFailedMock).not.toHaveBeenCalled();
      } else {
        expect(markTaskFailedMock).toHaveBeenCalledWith(
          task.id,
          "temporary agent failure",
        );
        expect(markTaskRetryableMock).not.toHaveBeenCalled();
      }
      expect(markTaskCompletedMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    { notice: "queued", retried: 0, failed: 0 },
    { notice: "busy", retried: 1, failed: 0 },
    { notice: "unavailable", retried: 0, failed: 1 },
  ])(
    "handles a last failed try when the failure notice is $notice",
    async ({ notice, retried, failed }) => {
      process.env.NODE_ENV = "development";
      const task = {
        id: "last-try-task",
        platform: "fake",
        externalThreadId: "thread-last-try",
        payload: JSON.stringify({
          incoming: {
            platform: "fake",
            externalThreadId: "thread-last-try",
            text: "hello",
            platformContext: {},
            timestamp: 1,
          },
        }),
        ownerEmail: "owner+qa@example.com",
        orgId: null,
        status: "processing",
        attempts: 3,
        errorMessage: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        completedAt: null,
      };
      claimPendingTaskMock.mockResolvedValueOnce(task);
      processIntegrationTaskMock.mockRejectedValueOnce(
        new Error("setup failed"),
      );
      queueIntegrationFailureNoticeMock.mockResolvedValueOnce(notice);
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

      const result = await dispatch(
        nitroApp,
        "/_agent-native/integrations/process-task",
        "POST",
        { taskId: task.id },
      );

      expect(result.status).toBe(500);
      expect(queueIntegrationFailureNoticeMock).toHaveBeenCalledWith(
        task.id,
        "setup failed",
      );
      expect(markTaskRetryableMock).toHaveBeenCalledTimes(retried);
      expect(markTaskFailedMock).toHaveBeenCalledTimes(failed);
    },
  );

  it("finishes a checkpointed campaign delivery without rerunning the agent", async () => {
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    process.env.A2A_SECRET = "test-secret";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    const baseTask = claimedTask(1);
    const task = {
      ...baseTask,
      payload: JSON.stringify({
        kind: "response-delivery",
        incoming: JSON.parse(baseTask.payload).incoming,
        message: { text: "Parent checkpoint", platformContext: {} },
        deliveryReceipt: { status: "delivered", messageRefs: ["parent-1"] },
        campaignTerminalStatus: "completed",
      }),
    };
    getPendingTaskMock.mockResolvedValueOnce(task);
    const sendResponse = vi.fn(adapter.sendResponse);
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const timestamp = Date.now();
    const signature = createHmac("sha256", process.env.A2A_SECRET)
      .update(`${task.id}:${timestamp}`)
      .digest("hex");
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
      { authorization: `Bearer ${timestamp}.${signature}` },
    );

    expect(result.status).toBe(200);
    expect(claimPendingTaskMock).not.toHaveBeenCalled();
    expect(sendResponse).not.toHaveBeenCalled();
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(terminalizeIntegrationCampaignForTaskMock).toHaveBeenCalledWith(
      task.id,
      { status: "completed" },
    );
    expect(markTaskCompletedMock).toHaveBeenCalledWith(task.id);
  });

  it("does not continue a campaign whose task is more than a day old", async () => {
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    process.env.A2A_SECRET = "test-secret";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    const baseTask = claimedTask(1);
    const task = {
      ...baseTask,
      payload: JSON.stringify({
        kind: "response-delivery",
        incoming: JSON.parse(baseTask.payload).incoming,
        message: { text: "Weeks-old checkpoint", platformContext: {} },
        campaignTerminalStatus: "completed",
      }),
      createdAt: Date.now() - 25 * 60 * 60 * 1000,
      updatedAt: Date.now() - 60_000,
    };
    getPendingTaskMock.mockResolvedValueOnce(task);
    const sendResponse = vi.fn(adapter.sendResponse);
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const timestamp = Date.now();
    const signature = createHmac("sha256", process.env.A2A_SECRET)
      .update(`${task.id}:${timestamp}`)
      .digest("hex");
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
      { authorization: `Bearer ${timestamp}.${signature}` },
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      ok: true,
      skipped: "campaign-task-expired",
    });
    expect(sendResponse).not.toHaveBeenCalled();
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(terminalizeIntegrationCampaignForTaskMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
    expect(markTaskFailedMock).not.toHaveBeenCalled();
  });

  it("leases an unreceipted campaign delivery so overlapping wakes send once", async () => {
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    process.env.A2A_SECRET = "test-secret";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    const sendResponse = vi.fn(async () => ({
      status: "delivered" as const,
      messageRefs: ["reply-once"],
    }));
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const baseTask = claimedTask(1);
    const task = {
      ...baseTask,
      payload: JSON.stringify({
        kind: "response-delivery",
        incoming: JSON.parse(baseTask.payload).incoming,
        message: { text: "Campaign stopped safely", platformContext: {} },
        campaignTerminalStatus: "failed",
      }),
    };
    getPendingTaskMock.mockResolvedValueOnce(task).mockResolvedValueOnce(task);
    claimIntegrationCampaignDeliveryForTaskMock
      .mockResolvedValueOnce({ id: "campaign-1", status: "processing" })
      .mockResolvedValueOnce(null);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const results = await Promise.all([
      dispatch(
        nitroApp,
        "/_agent-native/integrations/process-task",
        "POST",
        {
          taskId: task.id,
          __integrationCampaignContinuation: true,
        },
        signedTaskHeaders(task.id),
      ),
      dispatch(
        nitroApp,
        "/_agent-native/integrations/process-task",
        "POST",
        {
          taskId: task.id,
          __integrationCampaignContinuation: true,
        },
        signedTaskHeaders(task.id),
      ),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([200, 202]);
    expect(sendResponse).toHaveBeenCalledOnce();
    expect(failIntegrationCampaignMock).toHaveBeenCalledWith(
      "campaign-1",
      expect.objectContaining({
        runId: expect.stringContaining("integration-delivery-"),
        leaseToken: expect.any(String),
      }),
    );
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
  });

  it("fails a queued continuation closed after the durable scope is disabled", async () => {
    process.env.NODE_ENV = "development";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "false";
    delete process.env.A2A_SECRET;
    const task = claimedTask(1);
    getPendingTaskMock.mockResolvedValueOnce(task);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ ok: true, failed: "campaign-disabled" });
    expect(failDisabledIntegrationCampaignTaskMock).toHaveBeenCalledWith(
      task.id,
    );
    expect(claimPendingTaskMock).not.toHaveBeenCalled();
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it("pauses a queued continuation when the runtime flag is unavailable", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
    delete process.env.A2A_SECRET;
    const task = claimedTask(1);
    getPendingTaskMock.mockResolvedValueOnce(task);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
    );

    expect(result.status).toBe(202);
    expect(result.body).toEqual({
      ok: true,
      paused: "durable-runtime-unavailable",
    });
    expect(failDisabledIntegrationCampaignTaskMock).not.toHaveBeenCalled();
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it("finishes an A2A parent after its partial receipt is reconciled last", async () => {
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    process.env.A2A_SECRET = "test-secret";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    getA2AContinuationTaskOutcomeMock.mockResolvedValueOnce(
      "terminal-delivered",
    );
    const baseTask = claimedTask(1);
    const task = {
      ...baseTask,
      payload: JSON.stringify({
        kind: "response-delivery",
        incoming: JSON.parse(baseTask.payload).incoming,
        message: { text: "The parent work is ready", platformContext: {} },
        deliveryReceipt: { status: "delivered", messageRefs: ["parent-1"] },
        awaitingA2ACompletion: true,
      }),
    };
    getPendingTaskMock.mockResolvedValueOnce(task);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
      signedTaskHeaders(task.id),
    );

    expect(result.status).toBe(200);
    expect(completeIntegrationCampaignTaskAfterA2AMock).toHaveBeenCalledWith(
      task.id,
    );
    expect(markTaskCompletedMock).toHaveBeenCalledWith(task.id);
  });

  it("finishes a history-finalized A2A parent after its rollout scope is disabled", async () => {
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    process.env.A2A_SECRET = "test-secret";
    delete process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
    getA2AContinuationTaskOutcomeMock.mockResolvedValueOnce(
      "terminal-delivered",
    );
    const baseTask = claimedTask(1);
    const task = {
      ...baseTask,
      payload: JSON.stringify({
        kind: "response-delivery",
        incoming: JSON.parse(baseTask.payload).incoming,
        message: { text: "The parent work is ready", platformContext: {} },
        awaitingA2ACompletion: true,
      }),
    };
    getPendingTaskMock.mockResolvedValueOnce(task);
    const sendResponse = vi.fn(adapter.sendResponse);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [{ ...adapter, sendResponse }],
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
      signedTaskHeaders(task.id),
    );

    expect(result.status).toBe(200);
    expect(failDisabledIntegrationCampaignTaskMock).not.toHaveBeenCalled();
    expect(completeIntegrationCampaignTaskAfterA2AMock).toHaveBeenCalledWith(
      task.id,
    );
    expect(sendResponse).not.toHaveBeenCalled();
  });

  it("does not send an unreceipted campaign delivery after scope is disabled", async () => {
    process.env.NODE_ENV = "development";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "false";
    const baseTask = claimedTask(1);
    const task = {
      ...baseTask,
      payload: JSON.stringify({
        kind: "response-delivery",
        incoming: JSON.parse(baseTask.payload).incoming,
        message: { text: "Do not send this", platformContext: {} },
        campaignTerminalStatus: "completed",
      }),
    };
    getPendingTaskMock.mockResolvedValueOnce(task);
    const sendResponse = vi.fn(adapter.sendResponse);
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ ok: true, failed: "campaign-disabled" });
    expect(failDisabledIntegrationCampaignTaskMock).toHaveBeenCalledWith(
      task.id,
    );
    expect(sendResponse).not.toHaveBeenCalled();
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
  });

  it("reconciles a confirmed campaign delivery even after scope is disabled", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
    const baseTask = claimedTask(1);
    const task = {
      ...baseTask,
      payload: JSON.stringify({
        kind: "response-delivery",
        incoming: JSON.parse(baseTask.payload).incoming,
        message: { text: "Campaign stopped safely", platformContext: {} },
        deliveryReceipt: { status: "delivered", messageRefs: ["reply-1"] },
        campaignTerminalStatus: "failed",
      }),
    };
    getPendingTaskMock.mockResolvedValueOnce(task);
    const sendResponse = vi.fn(adapter.sendResponse);
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
    );

    expect(result.status).toBe(200);
    expect(sendResponse).not.toHaveBeenCalled();
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(failDisabledIntegrationCampaignTaskMock).not.toHaveBeenCalled();
    expect(terminalizeIntegrationCampaignForTaskMock).toHaveBeenCalledWith(
      task.id,
      expect.objectContaining({ status: "failed" }),
    );
    expect(markTaskFailedMock).toHaveBeenCalledWith(
      task.id,
      expect.stringContaining("exhausted"),
    );
  });

  it("keeps an A2A-waiting campaign active after reconciling its partial receipt", async () => {
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    process.env.A2A_SECRET = "test-secret";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    const baseTask = claimedTask(1);
    const task = {
      ...baseTask,
      payload: JSON.stringify({
        kind: "response-delivery",
        incoming: JSON.parse(baseTask.payload).incoming,
        message: { text: "The parent work is ready", platformContext: {} },
        deliveryReceipt: { status: "delivered", messageRefs: ["parent-1"] },
        awaitingA2ACompletion: true,
      }),
    };
    getPendingTaskMock.mockResolvedValueOnce(task);
    const sendResponse = vi.fn(adapter.sendResponse);
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id, __integrationCampaignContinuation: true },
      signedTaskHeaders(task.id),
    );

    expect(result.status).toBe(202);
    expect(result.body).toEqual({
      ok: true,
      taskId: task.id,
      continuing: true,
    });
    expect(sendResponse).not.toHaveBeenCalled();
    expect(terminalizeIntegrationCampaignForTaskMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it("loads compact owner resources when processing queued integration tasks", async () => {
    process.env.NODE_ENV = "development";
    claimPendingTaskMock.mockResolvedValueOnce({
      id: "task-with-resources",
      platform: "fake",
      externalThreadId: "fake-thread",
      payload: JSON.stringify({
        incoming: {
          platform: "fake",
          externalThreadId: "fake-thread",
          text: "create an app",
          senderId: "UQA",
          platformContext: {},
          timestamp: Date.now(),
        },
      }),
      ownerEmail: "owner+qa@example.com",
      orgId: "org-qa",
      status: "processing",
      attempts: 1,
      errorMessage: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,
    });
    resourceGetByPathMock.mockImplementation(async (owner, path) => {
      if (owner === "shared" && path === "AGENTS.md") {
        return { content: "Shared Dispatch instruction" };
      }
      if (owner === "organization:org-qa" && path === "AGENTS.md") {
        return { content: "Builder organization instruction" };
      }
      if (owner === "owner+qa@example.com" && path === "AGENTS.md") {
        return { content: "Personal Dispatch instruction" };
      }
      if (owner === "owner+qa@example.com" && path === "memory/MEMORY.md") {
        return { content: "Personal Dispatch memory" };
      }
      return null;
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [adapter],
      systemPrompt: "Base prompt.",
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: "task-with-resources" },
    );

    expect(result.status).toBe(200);
    expect(processIntegrationTaskMock).toHaveBeenCalledTimes(1);
    const [, options] = processIntegrationTaskMock.mock.calls[0];
    expect(options.systemPrompt).toContain("Base prompt.");
    expect(options.systemPrompt).toContain("Shared Dispatch instruction");
    expect(options.systemPrompt).toContain(
      "`save-memory` writes personal memory (memory/MEMORY.md) immediately without extra approval",
    );
    expect(options.systemPrompt).toContain("Builder organization instruction");
    // oracle-change: compact prompts now carry the owner's personal memory index across chats
    expect(options.systemPrompt).toContain("Personal Dispatch memory");
    expect(resourceGetByPathMock).toHaveBeenCalledWith(
      "owner+qa@example.com",
      "memory/MEMORY.md",
      { orgId: "org-qa" },
    );
    expect(markTaskCompletedMock).toHaveBeenCalledWith("task-with-resources");
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      {
        userEmail: "owner+qa@example.com",
        orgId: "org-qa",
        isIntegrationCaller: true,
      },
      expect.any(Function),
    );
  });

  it("preserves the queued successor's channel scope during immediate dispatch", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(1);
    claimPendingTaskMock.mockResolvedValueOnce(task);
    getNextPendingTaskForThreadMock.mockResolvedValueOnce({
      id: "next-task",
      dispatchScope: "channel-7",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(200);
    expect(dispatchPendingIntegrationTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: "next-task",
        task: {
          platform: task.platform,
          externalThreadId: task.externalThreadId,
          platformContext: { channelId: "channel-7" },
        },
      }),
    );
  });

  it("checkpoints a failed reply for delivery-only retry without rerunning the agent", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(1);
    const deliveryPayload = {
      kind: "response-delivery" as const,
      incoming: JSON.parse(task.payload).incoming,
      message: { text: "Updated /page/request_123", platformContext: {} },
    };
    claimPendingTaskMock.mockResolvedValueOnce(task);
    processIntegrationTaskMock.mockResolvedValueOnce({
      status: "delivery-pending",
      payload: deliveryPayload,
      errorMessage: "Slack response delivery failed",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(202);
    expect(markTaskDeliveryRetryableMock).toHaveBeenCalledWith(
      task.id,
      JSON.stringify(deliveryPayload),
      "Slack response delivery failed",
    );
    expect(stageTaskDeliveryPayloadMock).not.toHaveBeenCalled();
    expect(markTaskRetryableMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it("atomically releases a terminal campaign into delivery-only retry", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(1);
    const deliveryPayload = {
      kind: "response-delivery" as const,
      incoming: JSON.parse(task.payload).incoming,
      message: { text: "Campaign stopped safely", platformContext: {} },
      campaignTerminalStatus: "failed" as const,
    };
    claimPendingTaskMock.mockResolvedValueOnce(task);
    processIntegrationTaskMock.mockResolvedValueOnce({
      status: "delivery-pending",
      payload: deliveryPayload,
      errorMessage: "Slack response delivery failed",
      campaignLease: {
        campaignId: "campaign-1",
        runId: "run-1",
        leaseToken: "lease-1",
        campaignStatus: "failed",
      },
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(202);
    expect(
      transitionIntegrationCampaignTaskToDeliveryRetryMock,
    ).toHaveBeenCalledWith(task.id, {
      payload: JSON.stringify(deliveryPayload),
      errorMessage: "Slack response delivery failed",
      campaignStatus: "failed",
      campaignId: "campaign-1",
      runId: "run-1",
      leaseToken: "lease-1",
    });
    expect(markTaskDeliveryRetryableMock).not.toHaveBeenCalled();
    expect(processIntegrationTaskMock).toHaveBeenCalledOnce();
    expect(dispatchPendingIntegrationTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: task.id }),
    );
    expect(
      dispatchPendingIntegrationTaskMock.mock.calls.at(-1)?.[0]
        ?.campaignContinuation,
    ).toBeUndefined();
  });

  it("hands partial A2A delivery retry custody to the continuation without reopening the task", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(1);
    const deliveryPayload = {
      kind: "response-delivery" as const,
      incoming: JSON.parse(task.payload).incoming,
      message: { text: "Parent result", platformContext: {} },
      awaitingA2ACompletion: true as const,
    };
    claimPendingTaskMock.mockResolvedValueOnce(task);
    processIntegrationTaskMock.mockResolvedValueOnce({
      status: "delivery-pending",
      payload: deliveryPayload,
      errorMessage: "Slack response delivery failed",
      campaignLease: {
        campaignId: "campaign-1",
        runId: "run-1",
        leaseToken: "lease-1",
        campaignStatus: "waiting-a2a",
      },
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(202);
    expect(
      transitionIntegrationCampaignTaskToA2AReceiptRetryMock,
    ).toHaveBeenCalledWith(
      task.id,
      expect.objectContaining({
        payload: JSON.stringify(deliveryPayload),
        campaignId: "campaign-1",
        runId: "run-1",
        leaseToken: "lease-1",
      }),
    );
    expect(markTaskDeliveryRetryableMock).not.toHaveBeenCalled();
    expect(dispatchPendingIntegrationTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: task.id,
        campaignContinuation: true,
        allowPortableConfirmedReceiptReconciliation: false,
      }),
    );
  });

  it("retries partial A2A history while preserving processing custody", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(1);
    const deliveryPayload = {
      kind: "response-delivery" as const,
      incoming: JSON.parse(task.payload).incoming,
      message: { text: "Parent result", platformContext: {} },
      deliveryReceipt: { status: "delivered" as const },
      awaitingA2ACompletion: true as const,
    };
    claimPendingTaskMock.mockResolvedValueOnce(task);
    processIntegrationTaskMock.mockResolvedValueOnce({
      status: "delivery-pending",
      payload: deliveryPayload,
      errorMessage: "history checkpoint failed",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(202);
    expect(
      refreshIntegrationCampaignTaskA2AReceiptRetryMock,
    ).toHaveBeenCalledWith(task.id, {
      payload: JSON.stringify(deliveryPayload),
      errorMessage: "history checkpoint failed",
    });
    expect(markTaskDeliveryRetryableMock).not.toHaveBeenCalled();
    expect(dispatchPendingIntegrationTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: task.id,
        campaignContinuation: true,
        allowPortableConfirmedReceiptReconciliation: true,
      }),
    );
  });

  it("lets a successor campaign keep custody when the delivery lease is superseded", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(1);
    const deliveryPayload = {
      kind: "response-delivery" as const,
      incoming: JSON.parse(task.payload).incoming,
      message: { text: "Stale result", platformContext: {} },
      campaignTerminalStatus: "completed" as const,
    };
    claimPendingTaskMock.mockResolvedValueOnce(task);
    processIntegrationTaskMock.mockResolvedValueOnce({
      status: "delivery-pending",
      payload: deliveryPayload,
      errorMessage: "Slack response delivery failed",
      campaignLease: {
        campaignId: "campaign-1",
        runId: "stale-run",
        leaseToken: "stale-lease",
        campaignStatus: "completed",
      },
    });
    transitionIntegrationCampaignTaskToDeliveryRetryMock.mockResolvedValueOnce(
      false,
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(202);
    expect(result.body).toEqual({
      ok: true,
      taskId: task.id,
      continuing: true,
    });
    expect(dispatchPendingIntegrationTaskMock).not.toHaveBeenCalled();
    expect(
      failIntegrationCampaignTaskDeliveryContainmentMock,
    ).not.toHaveBeenCalled();
    expect(markTaskDeliveryRetryableMock).not.toHaveBeenCalled();
  });

  it("fails closed instead of requeuing stale payload when the atomic delivery transition fails", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(1);
    const deliveryPayload = {
      kind: "response-delivery" as const,
      incoming: JSON.parse(task.payload).incoming,
      message: { text: "Updated /page/request_123", platformContext: {} },
      deliveryReceipt: { status: "delivered" as const },
      userMessageId: "user-1",
      assistantMessageId: "assistant-1",
    };
    claimPendingTaskMock.mockResolvedValueOnce(task);
    processIntegrationTaskMock.mockResolvedValueOnce({
      status: "delivery-pending",
      payload: deliveryPayload,
      errorMessage: "history checkpoint failed",
    });
    markTaskDeliveryRetryableMock.mockRejectedValueOnce(
      new Error("database transition failed"),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(500);
    expect(
      failIntegrationCampaignTaskDeliveryContainmentMock,
    ).toHaveBeenCalledWith(
      task.id,
      expect.stringContaining("database transition failed"),
    );
    expect(markTaskRetryableMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it.each(["telegram", "whatsapp", "microsoft-teams"])(
    "restores the stored %s service scope for a reply retry",
    async (platform) => {
      process.env.NODE_ENV = "production";
      process.env.A2A_SECRET = "fake-task-signing-key";
      const context = await vi.importActual<
        typeof import("../server/request-context.js")
      >("../server/request-context.js");
      const { getRequestContext } =
        await import("../server/request-context.js");
      vi.mocked(getRequestContext).mockImplementation(
        context.getRequestContext,
      );
      onTestFinished(() => {
        vi.mocked(getRequestContext).mockReset();
      });
      runWithRequestContextMock.mockImplementation((ctx, fn) =>
        context.runWithRequestContext(
          ctx as import("../server/request-context.js").RequestContext,
          fn,
        ),
      );
      const task = {
        ...claimedTask(2),
        platform,
        ownerEmail: `integration@${platform}`,
      };
      task.payload = JSON.stringify({
        kind: "response-delivery",
        principalType: "service",
        incoming: { ...JSON.parse(task.payload).incoming, platform },
        message: { text: "retry", platformContext: {} },
      });
      claimPendingTaskMock.mockResolvedValueOnce(task);
      let seen;
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({
        adapters: [
          {
            ...adapter,
            platform,
            async sendResponse() {
              seen = getRequestContext();
              return { status: "delivered" };
            },
          },
        ],
      })(nitroApp);
      const result = await dispatch(
        nitroApp,
        "/_agent-native/integrations/process-task",
        "POST",
        { taskId: task.id },
        signedTaskHeaders(task.id),
      );
      expect(result.status).toBe(200);
      expect(seen).toMatchObject({
        userEmail: task.ownerEmail,
        defaultAgentEngineScope: "deployment",
        isIntegrationCaller: true,
        integrationReplyPlatform: platform,
      });
      expect(processIntegrationTaskMock).not.toHaveBeenCalled();
      expect(markTaskCompletedMock).toHaveBeenCalledWith(task.id);
    },
  );

  it("delivers a response checkpoint without rerunning the mutation", async () => {
    process.env.NODE_ENV = "development";
    const sendResponse = vi.fn(async () => ({
      status: "delivered" as const,
      messageRefs: ["reply-1"],
    }));
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const task = claimedTask(2);
    const incoming = JSON.parse(task.payload).incoming;
    task.payload = JSON.stringify({
      kind: "response-delivery",
      incoming,
      message: { text: "Updated /page/request_123", platformContext: {} },
      placeholderRef: "stream-qa",
      strictTargetRef: true,
    });
    claimPendingTaskMock.mockResolvedValueOnce(task);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(200);
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Updated /page/request_123" }),
      expect.objectContaining({ externalThreadId: "fake-thread" }),
      {
        placeholderRef: "stream-qa",
        strictTargetRef: true,
        idempotencyKey: `integration-response:${task.id}`,
        reconcileAfter: task.createdAt,
      },
    );
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).toHaveBeenCalledWith(task.id);
  });

  it("atomically preserves a provider receipt when delivery checkpointing fails", async () => {
    process.env.NODE_ENV = "development";
    const sendResponse = vi.fn(async () => ({
      status: "delivered" as const,
      messageRefs: ["reply-sent-once"],
    }));
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const task = claimedTask(1);
    const incoming = JSON.parse(task.payload).incoming;
    task.payload = JSON.stringify({
      kind: "response-delivery",
      incoming,
      message: { text: "Updated /page/request_123", platformContext: {} },
    });
    claimPendingTaskMock.mockResolvedValueOnce(task);
    stageTaskDeliveryPayloadMock.mockRejectedValueOnce(
      new Error("receipt checkpoint unavailable"),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const firstResult = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(firstResult.status).toBe(202);
    expect(sendResponse).toHaveBeenCalledOnce();
    const retryPayload = markTaskDeliveryRetryableMock.mock.calls.at(-1)?.[1];
    expect(typeof retryPayload).toBe("string");
    if (typeof retryPayload !== "string") {
      throw new Error("Expected an enriched delivery retry payload");
    }
    expect(JSON.parse(retryPayload)).toMatchObject({
      kind: "response-delivery",
      deliveryReceipt: {
        status: "delivered",
        messageRefs: ["reply-sent-once"],
      },
    });
    expect(markTaskRetryableMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).not.toHaveBeenCalled();

    claimPendingTaskMock.mockResolvedValueOnce({
      ...task,
      attempts: 2,
      payload: retryPayload,
    });
    const secondResult = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(secondResult.status).toBe(200);
    expect(sendResponse).toHaveBeenCalledOnce();
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).toHaveBeenCalledWith(task.id);
  });

  it("keeps an unconfirmed response checkpoint retryable", async () => {
    process.env.NODE_ENV = "development";
    const sendResponse = vi.fn(async () => undefined);
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const task = claimedTask(2);
    const incoming = JSON.parse(task.payload).incoming;
    task.payload = JSON.stringify({
      kind: "response-delivery",
      incoming,
      message: { text: "Updated /page/request_123", platformContext: {} },
    });
    claimPendingTaskMock.mockResolvedValueOnce(task);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(500);
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(markTaskRetryableMock).toHaveBeenCalledWith(
      task.id,
      "fake response completed without delivery proof",
    );
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it("finishes a provider-confirmed checkpoint without posting it twice", async () => {
    process.env.NODE_ENV = "development";
    const sendResponse = vi.fn();
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const task = claimedTask(2);
    const incoming = JSON.parse(task.payload).incoming;
    task.payload = JSON.stringify({
      kind: "response-delivery",
      incoming,
      message: { text: "Updated /page/request_123", platformContext: {} },
      deliveryReceipt: {
        status: "delivered",
        messageRefs: ["reply-already-sent"],
      },
      deliveredAt: "2026-07-17T15:00:00.000Z",
    });
    claimPendingTaskMock.mockResolvedValueOnce(task);
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(200);
    expect(sendResponse).not.toHaveBeenCalled();
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).toHaveBeenCalledWith(task.id);
  });

  it("keeps a confirmed delivery receipt retryable after history retries exhaust", async () => {
    process.env.NODE_ENV = "development";
    const sendResponse = vi.fn();
    const deliveryAdapter: PlatformAdapter = { ...adapter, sendResponse };
    const task = claimedTask(3);
    const incoming = JSON.parse(task.payload).incoming;
    const deliveryPayload = {
      kind: "response-delivery" as const,
      incoming,
      message: { text: "Updated /page/request_123", platformContext: {} },
      deliveryReceipt: {
        status: "delivered" as const,
        messageRefs: ["reply-already-sent"],
      },
      deliveredAt: "2026-07-17T15:00:00.000Z",
    };
    task.payload = JSON.stringify(deliveryPayload);
    claimPendingTaskMock.mockResolvedValueOnce(task);
    recordIntegrationResponseDeliveryMock.mockRejectedValueOnce(
      new Error("history database unavailable"),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [deliveryAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: task.id },
    );

    expect(result.status).toBe(202);
    expect(sendResponse).not.toHaveBeenCalled();
    expect(markTaskDeliveryRetryableMock).toHaveBeenCalledWith(
      task.id,
      JSON.stringify(deliveryPayload),
      expect.stringContaining("history database unavailable"),
    );
    expect(markTaskFailedMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it("contains a failed confirmed-delivery requeue transition", async () => {
    process.env.NODE_ENV = "development";
    const task = claimedTask(3);
    const incoming = JSON.parse(task.payload).incoming;
    task.payload = JSON.stringify({
      kind: "response-delivery",
      incoming,
      message: { text: "Updated /page/request_123", platformContext: {} },
      deliveryReceipt: { status: "delivered", messageRefs: ["reply-sent"] },
    });
    claimPendingTaskMock.mockResolvedValueOnce(task);
    recordIntegrationResponseDeliveryMock.mockRejectedValueOnce(
      new Error("history database unavailable"),
    );
    markTaskDeliveryRetryableMock.mockRejectedValueOnce(
      new Error("retry transition unavailable"),
    );
    getNextPendingTaskForThreadMock.mockResolvedValueOnce({
      id: "successor-task",
      dispatchScope: "C-SUCCESSOR",
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    await expect(
      dispatch(nitroApp, "/_agent-native/integrations/process-task", "POST", {
        taskId: task.id,
      }),
    ).resolves.toMatchObject({ status: 500 });
    expect(
      failIntegrationCampaignTaskDeliveryContainmentMock,
    ).toHaveBeenCalledWith(
      task.id,
      expect.stringContaining("retry transition unavailable"),
    );
    expect(markTaskFailedMock).not.toHaveBeenCalled();
    expect(dispatchPendingIntegrationTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: "successor-task",
        task: expect.objectContaining({
          platformContext: { channelId: "C-SUCCESSOR" },
        }),
      }),
    );
  });

  it("delivers persisted system notices from the fresh task processor", async () => {
    process.env.NODE_ENV = "development";
    const sendSystemNotice = vi.fn(async () => {});
    const noticeAdapter: PlatformAdapter = {
      ...adapter,
      platform: "slack",
      label: "Slack",
      sendSystemNotice,
    };
    const incoming = {
      platform: "slack",
      externalThreadId: "A1:T1:D1:4.4",
      text: "",
      senderId: "U1",
      tenantId: "T1",
      conversationType: "dm",
      platformContext: { teamId: "T1", channelId: "D1" },
      timestamp: Date.now(),
    };
    claimPendingTaskMock.mockResolvedValueOnce({
      id: "notice-task",
      platform: "slack",
      externalThreadId: incoming.externalThreadId,
      payload: JSON.stringify({
        kind: "system-notice",
        incoming,
        text: "Please reconnect Slack.",
        dedupeKey: "decline:T1:U1:unverified",
        dedupeTtlMs: 300_000,
      }),
      ownerEmail: "integration@slack",
      orgId: null,
      status: "processing",
      attempts: 1,
      errorMessage: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [noticeAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: "notice-task" },
    );

    expect(result.status).toBe(200);
    expect(sendSystemNotice).toHaveBeenCalledWith(
      expect.objectContaining({ externalThreadId: incoming.externalThreadId }),
      "Please reconnect Slack.",
      {
        dedupeKey: "decline:T1:U1:unverified",
        dedupeTtlMs: 300_000,
      },
    );
    expect(processIntegrationTaskMock).not.toHaveBeenCalled();
    expect(markTaskCompletedMock).toHaveBeenCalledWith("notice-task");
  });

  it("retries persisted system notices when delivery fails", async () => {
    process.env.NODE_ENV = "development";
    const sendSystemNotice = vi.fn(async () => {
      throw new Error("Slack bot token not configured for system notice");
    });
    const noticeAdapter: PlatformAdapter = {
      ...adapter,
      platform: "slack",
      label: "Slack",
      sendSystemNotice,
    };
    const incoming = {
      platform: "slack",
      externalThreadId: "A1:T1:D1:5.5",
      text: "",
      senderId: "U1",
      tenantId: "T1",
      conversationType: "dm",
      platformContext: { teamId: "T1", channelId: "D1" },
      timestamp: Date.now(),
    };
    claimPendingTaskMock.mockResolvedValueOnce({
      id: "notice-task-retry",
      platform: "slack",
      externalThreadId: "system-notice:notice-task-retry",
      payload: JSON.stringify({
        kind: "system-notice",
        incoming,
        text: "Please reconnect Slack.",
      }),
      ownerEmail: "integration@slack",
      orgId: null,
      status: "processing",
      attempts: 1,
      errorMessage: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [noticeAdapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: "notice-task-retry" },
    );

    expect(result.status).toBe(500);
    expect(sendSystemNotice).toHaveBeenCalledTimes(1);
    expect(markTaskRetryableMock).toHaveBeenCalledWith(
      "notice-task-retry",
      "Slack bot token not configured for system notice",
    );
    expect(markTaskCompletedMock).not.toHaveBeenCalled();
  });

  it("reschedules transient processor failures without terminally scrubbing the task", async () => {
    process.env.NODE_ENV = "development";
    claimPendingTaskMock.mockResolvedValueOnce(claimedTask(1));
    processIntegrationTaskMock.mockRejectedValueOnce(
      new Error("temporary downstream outage"),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: "task-attempt-1" },
    );

    expect(result.status).toBe(500);
    expect(markTaskRetryableMock).toHaveBeenCalledWith(
      "task-attempt-1",
      "temporary downstream outage",
    );
    expect(markTaskFailedMock).not.toHaveBeenCalled();
  });

  it("keeps an escaped A2A continuation processor failure in durable recovery custody", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.A2A_SECRET;
    processA2AContinuationByIdMock.mockRejectedValueOnce(
      new Error("temporary continuation store outage"),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-a2a-continuation",
      "POST",
      { continuationId: "cont-boundary-failure" },
    );

    expect(result.status).toBe(500);
    expect(
      recoverA2AContinuationAfterProcessorFailureMock,
    ).toHaveBeenCalledWith(
      "cont-boundary-failure",
      expect.objectContaining({
        adapters: expect.any(Map),
        reason: "temporary continuation store outage",
      }),
    );
    expect(failA2AContinuationMock).not.toHaveBeenCalled();
  });

  it("terminally fails a processor task only after its retry budget is exhausted", async () => {
    process.env.NODE_ENV = "development";
    claimPendingTaskMock.mockResolvedValueOnce(claimedTask(3));
    processIntegrationTaskMock.mockRejectedValueOnce(
      new Error("permanent after retries"),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({ adapters: [adapter] })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/process-task",
      "POST",
      { taskId: "task-attempt-3" },
    );

    expect(result.status).toBe(500);
    expect(markTaskFailedMock).toHaveBeenCalledWith(
      "task-attempt-3",
      "permanent after retries",
    );
    expect(markTaskRetryableMock).not.toHaveBeenCalled();
  });

  it("defers scoped resource loading until after webhook acknowledgement", async () => {
    isOrgMemberMock.mockResolvedValue(true);
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
      owner: "owner+qa@example.com",
    });
    resolveOrgScopeForEmailMock.mockResolvedValueOnce({
      status: "organization",
      orgId: "org-owner",
    });
    resourceGetByPathMock.mockImplementation(async (owner, path) => {
      if (owner === "shared" && path === "AGENTS.md") {
        return { content: "Shared Dispatch instruction" };
      }
      if (owner === "owner+qa@example.com" && path === "AGENTS.md") {
        return { content: "Personal Dispatch instruction" };
      }
      if (owner === "owner+qa@example.com" && path === "memory/MEMORY.md") {
        return { content: "Personal Dispatch memory" };
      }
      return null;
    });
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "create an app",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    let activeCredentialContext: unknown = null;
    runWithRequestContextMock.mockImplementation(
      async (context: unknown, fn: () => unknown) => {
        const previous = activeCredentialContext;
        activeCredentialContext = context;
        try {
          return await fn();
        } finally {
          activeCredentialContext = previous;
        }
      },
    );
    const resolveOwner = vi.fn(async () => {
      expect(activeCredentialContext).toEqual({
        userEmail: "owner+qa@example.com",
        orgId: "org-owner",
        isIntegrationCaller: true,
      });
      return "owner+qa@example.com";
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      systemPrompt: "Base prompt.",
      resolveOwner,
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(resolveOrgScopeForEmailMock).toHaveBeenCalledWith(
      "owner+qa@example.com",
    );
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      {
        userEmail: "owner+qa@example.com",
        orgId: "org-owner",
        isIntegrationCaller: true,
      },
      expect.any(Function),
    );
    expect(handleWebhookMock).toHaveBeenCalledTimes(1);
    expect(resolveOwner).toHaveBeenCalledTimes(1);
    const [, options] = handleWebhookMock.mock.calls[0];
    expect(options.systemPrompt).toBe("Base prompt.");
    expect(options.ownerEmail).toBe("owner+qa@example.com");
    expect(resourceGetByPathMock).not.toHaveBeenCalled();
    expect(options.initialToolNames).toEqual([]);
  });

  it("runs a webhook in the organization recorded on the channel", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true, ownerOrgId: "org-first" },
      owner: "owner+qa@example.com",
    });
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-second",
    });
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveOwner: async () => "owner+qa@example.com",
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      {
        userEmail: "owner+qa@example.com",
        orgId: "org-first",
        isIntegrationCaller: true,
      },
      expect.any(Function),
    );
    expect(runWithRequestContextMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ orgId: "org-second" }),
      expect.any(Function),
    );
  });

  it("ignores a webhook whose sender runs in another organization than the channel's", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true, ownerOrgId: "org-a" },
      owner: "admin@example.test",
    } as never);
    isOrgMemberMock.mockResolvedValue(true);
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveExecutionContext: async () => ({
        ownerEmail: "member@example.test",
        orgId: "org-b",
        principalType: "user" as const,
      }),
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(handleWebhookMock).toHaveBeenCalledTimes(0);
  });

  it("ignores a webhook whose sender is no longer a member of the channel's organization", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true, ownerOrgId: "org-a" },
      owner: "admin@example.test",
    } as never);
    isOrgMemberMock.mockResolvedValue(false);
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveExecutionContext: async () => ({
        ownerEmail: "member@example.test",
        orgId: "org-a",
        principalType: "user" as const,
      }),
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(handleWebhookMock).toHaveBeenCalledTimes(0);
  });

  it("returns a retryable 503 when the channel membership lookup fails", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true, ownerOrgId: "org-a" },
      owner: "admin@example.test",
    } as never);
    isOrgMemberMock.mockRejectedValue(new Error("lookup failed"));
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveExecutionContext: async () => ({
        ownerEmail: "member@example.test",
        orgId: "org-a",
        principalType: "user" as const,
      }),
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(503);
    expect(handleWebhookMock).toHaveBeenCalledTimes(0);
  });

  it("returns a retryable 503 when a legacy channel's organization lookup fails", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
      owner: "admin@example.test",
    } as never);
    resolveOrgScopeForEmailMock.mockRejectedValue(new Error("scope failed"));
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveExecutionContext: async () => ({
        ownerEmail: "member@example.test",
        orgId: "org-a",
        principalType: "user" as const,
      }),
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(503);
    expect(handleWebhookMock).toHaveBeenCalledTimes(0);
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
  });

  it("records the resolved organization on a legacy channel", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
      owner: "admin@example.test",
    } as never);
    isOrgMemberMock.mockResolvedValue(true);
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-a",
    });
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveExecutionContext: async () => ({
        ownerEmail: "member@example.test",
        orgId: "org-a",
        principalType: "user" as const,
      }),
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(handleWebhookMock).toHaveBeenCalledTimes(1);
    expect(saveIntegrationConfigMock).toHaveBeenCalledTimes(1);
    expect(saveIntegrationConfigMock).toHaveBeenCalledWith(
      "fake",
      { enabled: true, ownerOrgId: "org-a" },
      "default",
      "admin@example.test",
    );
  });

  it("does not resolve the owner's scope when the channel records an organization", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true, ownerOrgId: "org-a" },
      owner: "admin@example.test",
    } as never);
    isOrgMemberMock.mockResolvedValue(true);
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveExecutionContext: async () => ({
        ownerEmail: "member@example.test",
        orgId: "org-a",
        principalType: "user" as const,
      }),
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
    expect(saveIntegrationConfigMock).not.toHaveBeenCalled();
  });

  it("runs a webhook for a member of the channel's organization", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true, ownerOrgId: "org-a" },
      owner: "admin@example.test",
    } as never);
    isOrgMemberMock.mockResolvedValue(true);
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveExecutionContext: async () => ({
        ownerEmail: "member@example.test",
        orgId: "org-a",
        principalType: "user" as const,
      }),
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(handleWebhookMock).toHaveBeenCalledTimes(1);
    expect(isOrgMemberMock).toHaveBeenCalledWith(
      "org-a",
      "member@example.test",
    );
  });

  it("runs a webhook as before when the channel has no recorded organization", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true, ownerOrgId: null },
      owner: "admin@example.test",
    } as never);
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "fake-thread",
        text: "status",
        senderId: "UQA",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      resolveExecutionContext: async () => ({
        ownerEmail: "member@example.test",
        orgId: "org-b",
        principalType: "user" as const,
      }),
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(handleWebhookMock).toHaveBeenCalledTimes(1);
  });

  it("passes the app's own action names as initialToolNames so framework additions defer behind tool-search", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "thread-qa",
        text: "hello",
        senderName: "QA User",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    handleWebhookMock.mockResolvedValue({ status: 200, body: "ok" });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      systemPrompt: "Base prompt.",
      actions: {
        "template-action": {
          tool: { description: "App action", parameters: {} },
          run: async () => "ok",
        } as any,
      },
    })(nitroApp);

    await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(handleWebhookMock).toHaveBeenCalledTimes(1);
    const [, options] = handleWebhookMock.mock.calls[0];
    expect(options.initialToolNames).toEqual(["template-action"]);
    expect(Object.keys(options.actions)).toEqual(
      expect.arrayContaining(["call-agent", "template-action"]),
    );
  });

  it("leaves call-agent out of the registry when callAgent is false", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "thread-qa",
        text: "hello",
        senderName: "QA User",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    handleWebhookMock.mockResolvedValue({ status: 200, body: "ok" });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      systemPrompt: "Base prompt.",
      callAgent: false,
      initialToolNames: [],
      actions: {
        "template-action": {
          tool: { description: "App action", parameters: {} },
          run: async () => "ok",
        } as any,
      },
    })(nitroApp);

    await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(handleWebhookMock).toHaveBeenCalledTimes(1);
    const [, options] = handleWebhookMock.mock.calls[0];
    expect(Object.keys(options.actions)).toContain("template-action");
    expect(Object.keys(options.actions)).not.toContain("call-agent");
    expect(options.initialToolNames).toEqual([]);
  });

  it.each([
    { initialToolNames: undefined, expected: ["starter", "deferred"] },
    {
      initialToolNames: Object.freeze(["starter"]),
      expected: ["starter"],
    },
    { initialToolNames: Object.freeze([] as string[]), expected: [] },
  ])(
    "propagates initial tools $expected to webhooks, queued tasks, and Google Docs",
    async ({ initialToolNames, expected }) => {
      process.env.NODE_ENV = "development";
      getSessionMock.mockResolvedValue({ email: "owner@example.test" });
      const incomingAdapter: PlatformAdapter = {
        ...adapter,
        parseIncomingMessage: async () => ({
          platform: "fake",
          externalThreadId: "thread-qa",
          text: "hello",
          platformContext: {},
          timestamp: Date.now(),
        }),
      };
      const action = {
        tool: {
          description: "App action",
          parameters: { type: "object" as const, properties: {} },
        },
        run: async () => "ok",
      };
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({
        adapters: [
          incomingAdapter,
          { ...adapter, platform: "google-docs", label: "Google Docs" },
        ],
        actions: { starter: action, deferred: action },
        initialToolNames,
      })(nitroApp);
      getIntegrationConfigMock.mockResolvedValue({
        configData: { enabled: true },
      });

      const webhook = await dispatch(
        nitroApp,
        "/_agent-native/integrations/fake/webhook",
        "POST",
        { event: "message" },
      );
      const task = claimedTask(1);
      claimPendingTaskMock.mockResolvedValueOnce(task);
      processIntegrationTaskMock.mockResolvedValueOnce(undefined);
      const processor = await dispatch(
        nitroApp,
        "/_agent-native/integrations/process-task",
        "POST",
        { taskId: task.id },
      );
      const poller = await dispatch(
        nitroApp,
        "/_agent-native/integrations/google-docs/enable",
        "POST",
      );

      expect([webhook.status, processor.status, poller.status]).toEqual([
        200, 200, 200,
      ]);
      const forwarded = [
        handleWebhookMock.mock.calls[0][1],
        processIntegrationTaskMock.mock.calls[0][1],
        startGoogleDocsPollerMock.mock.calls.at(-1)![0],
      ];
      for (const options of forwarded) {
        expect(options.initialToolNames).toEqual(expected);
        expect(options.initialToolNames).not.toBe(initialToolNames);
        expect(Object.keys(options.actions)).toEqual(
          expect.arrayContaining(["starter", "deferred", "call-agent"]),
        );
      }
      if (initialToolNames) {
        forwarded[0].initialToolNames.push("added-by-consumer");
        expect(initialToolNames).toEqual(expected);
        expect(Object.isFrozen(initialToolNames)).toBe(true);
      }
    },
  );

  it("uses the app's initialToolNames for the first request and keeps the rest registered", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    const incomingAdapter: PlatformAdapter = {
      ...adapter,
      parseIncomingMessage: async () => ({
        platform: "fake",
        externalThreadId: "thread-qa",
        text: "hello",
        senderName: "QA User",
        platformContext: {},
        timestamp: Date.now(),
      }),
    };
    handleWebhookMock.mockResolvedValue({ status: 200, body: "ok" });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [incomingAdapter],
      systemPrompt: "Base prompt.",
      initialToolNames: ["eager-action"],
      actions: {
        "eager-action": {
          tool: { description: "Loaded up front", parameters: {} },
          run: async () => "ok",
        } as any,
        "deferred-action": {
          tool: { description: "Found through tool-search", parameters: {} },
          run: async () => "ok",
        } as any,
      },
    })(nitroApp);

    await dispatch(
      nitroApp,
      "/_agent-native/integrations/fake/webhook",
      "POST",
      { event: "message" },
    );

    expect(handleWebhookMock).toHaveBeenCalledTimes(1);
    const [, options] = handleWebhookMock.mock.calls[0];
    expect(options.initialToolNames).toEqual(["eager-action"]);
    expect(Object.keys(options.actions)).toEqual(
      expect.arrayContaining(["eager-action", "deferred-action"]),
    );
  });

  it("politely declines a Slack DM when the default identity ladder declines", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("ok")),
    );
    const sendSystemNotice = vi.fn(async () => {});
    const slackDmAdapter: PlatformAdapter = {
      ...adapter,
      platform: "slack",
      label: "Slack",
      parseIncomingMessage: async () => ({
        platform: "slack",
        externalThreadId: "A1:T1:D1:1.1",
        text: "hello",
        senderId: "U1",
        tenantId: "T1",
        conversationType: "dm",
        platformContext: { teamId: "T1", channelId: "D1" },
        timestamp: Date.now(),
      }),
      sendSystemNotice,
    };
    resolveDefaultExecutionContextMock.mockRejectedValueOnce(
      new IntegrationIdentityDeclinedError(
        "guest",
        "guest member declined",
        "This assistant is only available to members of this workspace's organization.",
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [slackDmAdapter],
      systemPrompt: "Base prompt.",
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(result.body).toBe("ok");
    expect(sendSystemNotice).not.toHaveBeenCalled();
    expect(insertPendingTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({
        platform: "slack",
        externalThreadId: expect.stringMatching(/^system-notice:notice-/),
        externalEventKey: expect.stringContaining(
          "system-notice:decline:T1:U1:guest:",
        ),
      }),
    );
    const persisted = JSON.parse(
      insertPendingTaskMock.mock.calls[0][0].payload,
    );
    expect(persisted).toEqual(
      expect.objectContaining({
        kind: "system-notice",
        text: "This assistant is only available to members of this workspace's organization.",
        dedupeKey: "decline:T1:U1:guest",
        dedupeTtlMs: 5 * 60 * 1_000,
      }),
    );
    expect(handleWebhookMock).not.toHaveBeenCalled();
  });

  it("keeps persisted system notices out of the user thread queue", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("ok")),
    );
    const slackDmAdapter: PlatformAdapter = {
      ...adapter,
      platform: "slack",
      label: "Slack",
      parseIncomingMessage: async () => ({
        platform: "slack",
        externalThreadId: "A1:T1:D1:notice-lane",
        text: "hello",
        senderId: "U1",
        tenantId: "T1",
        conversationType: "dm",
        platformContext: { teamId: "T1", channelId: "D1" },
        timestamp: Date.now(),
      }),
      sendSystemNotice: vi.fn(async () => {}),
    };
    resolveDefaultExecutionContextMock.mockRejectedValueOnce(
      new IntegrationIdentityDeclinedError(
        "guest",
        "guest member declined",
        "Members only.",
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [slackDmAdapter],
      systemPrompt: "Base prompt.",
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(insertPendingTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({
        externalThreadId: expect.stringMatching(/^system-notice:notice-/),
      }),
    );
    expect(insertPendingTaskMock.mock.calls[0][0].externalThreadId).not.toBe(
      "A1:T1:D1:notice-lane",
    );
    const persisted = JSON.parse(
      insertPendingTaskMock.mock.calls[0][0].payload,
    );
    expect(persisted.incoming.externalThreadId).toBe("A1:T1:D1:notice-lane");
  });

  it("does not let a legacy owner resolver bypass a declined Slack DM identity", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    const sendSystemNotice = vi.fn(async () => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("ok")),
    );
    const resolveOwner = vi.fn(async () => "legacy-owner@example.com");
    const slackDmAdapter: PlatformAdapter = {
      ...adapter,
      platform: "slack",
      label: "Slack",
      parseIncomingMessage: async () => ({
        platform: "slack",
        externalThreadId: "A1:T1:D1:1.1",
        text: "hello",
        senderId: "U1",
        tenantId: "T1",
        conversationType: "dm",
        platformContext: { teamId: "T1", channelId: "D1" },
        timestamp: Date.now(),
      }),
      sendSystemNotice,
    };
    resolveDefaultExecutionContextMock.mockRejectedValueOnce(
      new IntegrationIdentityDeclinedError(
        "guest",
        "guest member declined",
        "This assistant is only available to organization members.",
      ),
    );
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [slackDmAdapter],
      systemPrompt: "Base prompt.",
      resolveOwner,
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(sendSystemNotice).not.toHaveBeenCalled();
    expect(insertPendingTaskMock).toHaveBeenCalledTimes(1);
    expect(resolveOwner).not.toHaveBeenCalled();
    expect(handleWebhookMock).not.toHaveBeenCalled();
  });

  it("lets a custom execution-context resolver fully own Slack DM identity resolution", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    const slackDmAdapter: PlatformAdapter = {
      ...adapter,
      platform: "slack",
      label: "Slack",
      parseIncomingMessage: async () => ({
        platform: "slack",
        externalThreadId: "A1:T1:D1:custom-auth",
        text: "hello",
        senderId: "U-custom",
        tenantId: "T1",
        conversationType: "dm",
        platformContext: { teamId: "T1", channelId: "D1" },
        timestamp: Date.now(),
      }),
      sendSystemNotice: vi.fn(async () => {}),
    };
    const resolveExecutionContext = vi.fn(async () => ({
      ownerEmail: "custom-auth@example.test",
      orgId: "org-custom",
      principalType: "member" as const,
    }));
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [slackDmAdapter],
      systemPrompt: "Base prompt.",
      resolveExecutionContext,
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(resolveDefaultExecutionContextMock).not.toHaveBeenCalled();
    expect(resolveExecutionContext).toHaveBeenCalledTimes(1);
    expect(handleWebhookMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        ownerEmail: "custom-auth@example.test",
        orgId: "org-custom",
      }),
    );
  });

  it("fails closed for unlinked Slack DM members unless the anonymous org tier is explicitly enabled", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("ok")),
    );
    const slackDmAdapter: PlatformAdapter = {
      ...adapter,
      platform: "slack",
      label: "Slack",
      parseIncomingMessage: async () => ({
        platform: "slack",
        externalThreadId: "A1:T1:D1:2.2",
        text: "hello",
        senderId: "U-unlinked",
        tenantId: "T1",
        conversationType: "dm",
        platformContext: { teamId: "T1", channelId: "D1" },
        timestamp: Date.now(),
      }),
      sendSystemNotice: vi.fn(async () => {}),
    };
    resolveDefaultExecutionContextMock.mockResolvedValueOnce({
      ownerEmail: "integration@slack",
      orgId: "org-qa",
      principalType: "service",
      anonymousMember: true,
    });
    const resolveOwner = vi.fn(async () => "cross-org-sender@example.test");
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      appId: "mail",
      adapters: [slackDmAdapter],
      systemPrompt: "Base prompt.",
      resolveOwner,
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(handleWebhookMock).not.toHaveBeenCalled();
    expect(resolveOwner).not.toHaveBeenCalled();
    expect(insertPendingTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({
        externalThreadId: expect.stringMatching(/^system-notice:notice-/),
        externalEventKey: expect.stringContaining(
          "system-notice:anonymous-tier-disabled:T1:U-unlinked:",
        ),
      }),
    );
    const persisted = JSON.parse(
      insertPendingTaskMock.mock.calls[0][0].payload,
    );
    expect(persisted.text).toContain("users:read.email scope");
  });

  it("allows the anonymous Slack DM org tier only with explicit plugin opt-in", async () => {
    getIntegrationConfigMock.mockResolvedValueOnce({
      configData: { enabled: true },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("ok")),
    );
    const slackDmAdapter: PlatformAdapter = {
      ...adapter,
      platform: "slack",
      label: "Slack",
      parseIncomingMessage: async () => ({
        platform: "slack",
        externalThreadId: "A1:T1:D1:3.3",
        text: "hello",
        senderId: "U-opted-in",
        tenantId: "T1",
        conversationType: "dm",
        platformContext: { teamId: "T1", channelId: "D1" },
        timestamp: Date.now(),
      }),
      sendSystemNotice: vi.fn(async () => {}),
    };
    resolveDefaultExecutionContextMock.mockResolvedValueOnce({
      ownerEmail: "integration@slack",
      orgId: "org-qa",
      principalType: "service",
      anonymousMember: true,
    });
    const nitroApp = createNitroApp();
    await createIntegrationsPlugin({
      adapters: [slackDmAdapter],
      systemPrompt: "Base prompt.",
      allowAnonymousOrgScopedSlackDm: true,
    })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/integrations/slack/webhook",
      "POST",
      { event: "message" },
    );

    expect(result.status).toBe(200);
    expect(handleWebhookMock).toHaveBeenCalledTimes(1);
    expect(insertPendingTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({
        externalThreadId: expect.stringMatching(/^system-notice:notice-/),
        externalEventKey: expect.stringContaining(
          "system-notice:anonymous-tier:T1:U-opted-in:",
        ),
      }),
    );
  });

  it("persists stable decline dedupe keys per sender and reason", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      getIntegrationConfigMock.mockResolvedValue({
        configData: { enabled: true },
      });
      const slackDmAdapter: PlatformAdapter = {
        ...adapter,
        platform: "slack",
        label: "Slack",
        parseIncomingMessage: async () => ({
          platform: "slack",
          externalThreadId: "A9:T-dedupe:D-dedupe:1.1",
          text: "hello",
          senderId: "U-dedupe",
          tenantId: "T-dedupe",
          conversationType: "dm",
          platformContext: { teamId: "T-dedupe", channelId: "D-dedupe" },
          timestamp: Date.now(),
        }),
        sendSystemNotice: vi.fn(async () => {}),
      };
      const declineWith = (
        reason: ConstructorParameters<
          typeof IntegrationIdentityDeclinedError
        >[0],
      ) =>
        resolveDefaultExecutionContextMock.mockRejectedValueOnce(
          new IntegrationIdentityDeclinedError(
            reason,
            `${reason} declined`,
            `Declined: ${reason}.`,
          ),
        );
      const nitroApp = createNitroApp();
      await createIntegrationsPlugin({
        adapters: [slackDmAdapter],
        systemPrompt: "Base prompt.",
      })(nitroApp);
      const post = () =>
        dispatch(
          nitroApp,
          "/_agent-native/integrations/slack/webhook",
          "POST",
          {
            event: "message",
          },
        );

      declineWith("unverified");
      const first = await post();
      expect(first.status).toBe(200);
      expect(first.body).toBe("ok");
      expect(insertPendingTaskMock).toHaveBeenCalledTimes(1);

      declineWith("unverified");
      const second = await post();
      expect(second.status).toBe(200);
      expect(second.body).toBe("ok");
      expect(insertPendingTaskMock).toHaveBeenCalledTimes(2);
      expect(insertPendingTaskMock.mock.calls[0][0].externalEventKey).toBe(
        insertPendingTaskMock.mock.calls[1][0].externalEventKey,
      );

      declineWith("guest");
      const third = await post();
      expect(third.status).toBe(200);
      expect(insertPendingTaskMock).toHaveBeenCalledTimes(3);
      expect(insertPendingTaskMock.mock.calls[2][0].externalEventKey).not.toBe(
        insertPendingTaskMock.mock.calls[1][0].externalEventKey,
      );
      expect(handleWebhookMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
