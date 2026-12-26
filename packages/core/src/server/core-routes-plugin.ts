import { createHash } from "node:crypto";

import {
  assertBodySize,
  defineEventHandler,
  setResponseStatus,
  setResponseHeader,
  getMethod,
  getHeader,
  getRequestURL,
  readRawBody,
  getCookie,
  setCookie,
  deleteCookie,
} from "h3";
import type { H3Event } from "h3";
import { readMultipartFormData } from "h3";
import { z } from "zod";

import {
  readAgentAppModelDefaultSettings,
  normalizeAgentAppModelDefaultAppId,
} from "../agent/app-model-defaults.js";
import { CHATGPT_SUBSCRIPTION_CALLBACK_PATH } from "../agent/chatgpt-subscription-contract.js";
import { readDefaultAgentEngineSetting } from "../agent/default-agent-engine.js";
import {
  resolveAgentEngineStatus,
  type AgentEngineStatusDeps,
  type AgentEngineStatusResponse,
} from "../agent/engine-status.js";
import { registerBuiltinEngines } from "../agent/engine/builtin.js";
import type { CredentialFixer } from "../agent/engine/credential-state.js";
import {
  OPENAI_BASE_URL_ENV_VAR,
  PROVIDER_ENV_META,
} from "../agent/engine/provider-env-vars.js";
import type { AgentEngineEntry } from "../agent/engine/registry.js";
import {
  detectEngineFromEnvForRequest,
  detectEngineFromUserSecrets,
  isStoredEngineUsableForRequest,
} from "../agent/engine/registry.js";
import {
  canUpdateAgentLoopSettings,
  readAgentLoopSettings,
  resetAgentLoopSettings,
  validateMaxIterationsInput,
  writeAgentLoopSettings,
} from "../agent/loop-settings.js";
import {
  createBuilderSignupExperiment,
  builderSignupClientFailureExperimentId,
  setBuilderSignupVerifiedStarter,
  getBuilderSignupConnectError,
  getBuilderSignupTrackingIdentity,
} from "./builder-signup-experiment.js";
export {
  normalizeAgentEngineStatusModel,
  resolveAgentEngineStatus,
  type AgentEngineStatusResult,
  type AgentEngineStatusResponse,
  type AgentEngineStatusDeps,
} from "../agent/engine-status.js";
import { getAppConfig } from "../app-config/index.js";
import {
  getState,
  putState,
  compareAndSetState,
  deleteState,
  listComposeDrafts,
  getComposeDraft,
  putComposeDraft,
  saveComposeDraft,
  deleteComposeDraft,
  deleteAllComposeDrafts,
  getStateMany,
  putStateMany,
  APP_STATE_ANONYMOUS_OWNER_CONTEXT_KEY,
  type AppStateAnonymousOwnerResolver,
  APP_STATE_READ_FILTER_CONTEXT_KEY,
  type AppStateReadFilter,
} from "../application-state/handlers.js";
import {
  routeAuditAttribution,
  type AuditAttribution,
} from "../audit/attribution.js";
import { recordOrgAdminAuditEvent } from "../audit/org-admin.js";
import { mountBrowserSessionRoutes } from "../browser-sessions/routes.js";
import { scrubUrl } from "../client/url-scrub.js";
import { mountDbAdminRoutes } from "../db-admin/routes.js";
import {
  getDbExec,
  isProductionServerlessFunctionRuntime,
  type DbExec,
} from "../db/client.js";
import {
  getDatabaseRuntimeFingerprint,
  getEffectiveDatabaseEnvStatus,
  getRuntimeDebugFingerprint,
  runDatabaseSchemaHealthCheck,
  type DatabaseSchemaHealthResult,
} from "../db/runtime-diagnostics.js";
import { ssrfSafeFetch } from "../extensions/url-safety.js";
import {
  BUILDER_CREDIT_USAGE_REPORTING_FLAG,
  registerFeatureFlags,
} from "../feature-flags/registry.js";
import { uploadFile } from "../file-upload/index.js";
import { ensureS3FileUploadProvider } from "../file-upload/s3.js";
import { getFileUploadStatusForRequest } from "../file-upload/status.js";
import { mcpSettingsMessagesForLocale } from "../localization/mcp-settings-messages.js";
import { resolveLocaleFromRequest } from "../localization/server.js";
import { handleMcpConnect } from "../mcp/connect-route.js";
import {
  handleMcpOAuth,
  handleMcpOAuthAuthorizationServerMetadata,
  handleMcpOAuthProtectedResourceMetadata,
} from "../mcp/oauth-route.js";
import { MCP_ROUTE_PREFIXES } from "../mcp/route-paths.js";
import {
  isSlackWebhookConfigured,
  registerBuiltinNotificationChannels,
} from "../notifications/channels.js";
import { createNotificationsHandler } from "../notifications/routes.js";
import {
  getOrgContext,
  hasForbiddenOrgScope,
  hasOrgScopeResolutionUnavailable,
  resolveOrgScopeForEmail,
} from "../org/context.js";
import { isMissingOrganizationTableError } from "../org/membership.js";
import { builderStorageRecovery } from "../private-blob/attachment-ref.js";
import { ensureS3PrivateBlobProviders } from "../private-blob/s3-private.js";
import { createProgressHandler } from "../progress/routes.js";
import { REALTIME_POLL_LIVE_QUERY_PARAM } from "../realtime-protocol.js";
import {
  parseRemoteAgentAuth,
  parseRemoteAgentKind,
  parseRemoteAgentUrl,
  type RemoteAgentAuth,
  type RemoteAgentKind,
} from "../resources/metadata.js";
import { decryptSecretValue, encryptSecretValue } from "../secrets/crypto.js";
import { registerFrameworkSecrets } from "../secrets/register-framework-secrets.js";
import {
  createListSecretsHandler,
  createWriteSecretHandler,
  createTestSecretHandler,
  createAdHocSecretHandler,
} from "../secrets/routes.js";
import {
  getSetting,
  putSetting,
  deleteSetting,
  mutateSetting,
  listSettingsByPrefix,
} from "../settings/store.js";
import {
  getUserSetting,
  putUserSetting,
  deleteUserSetting,
} from "../settings/user-settings.js";
import { ANALYTICS_CLIENT_PLATFORM_PROPERTY } from "../shared/analytics-platform.js";
import {
  EMPTY_SPECULATION_RULES,
  resolveSsrCacheHeaders,
} from "../shared/cache-control.js";
import { normalizeCorsOrigin } from "../shared/cors-origin.js";
import { EMBED_TARGET_HEADER } from "../shared/embed-auth.js";
import { FIRST_RUN_ONBOARDING_EXPERIMENT_EVENT_NAMES } from "../shared/first-run-builder-credits-experiment.js";
import {
  isGoogleDefaultAvatarUrl,
  isGoogleProfileImageUrl,
} from "../shared/google-profile-image.js";
import { llmConnectionTrackingProperties } from "../shared/llm-connection.js";
import {
  corsAllowHeadersFor,
  EMBED_TRANSPLANT_HEADER,
  isMcpEmbedCorsOrigin,
  AGENT_NATIVE_CORS_EXPOSE_HEADERS,
  MCP_EMBED_CORS_ALLOW_HEADERS,
  shouldAllowMcpEmbedCredentials,
} from "../shared/mcp-embed-headers.js";
import { getRuntimeConfigReport } from "../shared/runtime-config.js";
import { startStagedUploadSweep } from "../staged-upload/sweep.js";
import { captureException } from "../tracking/error-capture.js";
import { track } from "../tracking/index.js";
import { registerBuiltinProviders } from "../tracking/providers.js";
import { validateTrackPayload } from "../tracking/route.js";
import { createAutomationsHandler } from "../triggers/routes.js";
import {
  isAgentChatAiSetupReady,
  isBuilderChatSetupReady,
} from "./agent-chat-ai-setup.js";
import { createAgentEngineApiKeyHandler } from "./agent-engine-api-key-route.js";
import { createAgentEngineDisconnectHandler } from "./agent-engine-default-model-route.js";
import { createAgentEngineOllamaModelsHandler } from "./agent-engine-ollama-models-route.js";
import { memoizeAgentEngineStatus } from "./agent-engine-status-cache.js";
import {
  readAnalyticsClientPlatformHeader,
  readBrowserSessionIdHeader,
  readBrowserTabIdHeader,
  resolveAgentRunOrgScope,
  resolveAgentRunOwnerContext,
} from "./agent-run-context.js";
import {
  AnStudioAccountError,
  anStudioLinkPendingKey,
  linkAnStudioKey,
} from "./an-studio-account.js";
import { isAnStudioFlagEnabled } from "./an-studio-service-account.js";
import { isAnonymousWaitlistSessionEmail } from "./anonymous-identity.js";
import { getConfiguredAppBasePath, stripAppBasePath } from "./app-base-path.js";
import { readAnalyticsSessionId } from "./attribution.js";
import { getSession, type AuthSession } from "./auth.js";
import { createAutomationFailureUnsubscribeHandler } from "./automation-failure-notifications.js";
import {
  getBetterAuthInternalAdapter,
  getBetterAuthSync,
} from "./better-auth-instance.js";
import {
  isBuilderReauthorizationRequired,
  resolveBuilderRequestAuthorization,
} from "./builder-api-auth.js";
import {
  BUILDER_CONNECT_PARAM,
  BUILDER_CONNECT_MODE_PARAM,
  BUILDER_AGENT_NATIVE_PROVISION_MODE,
  BUILDER_BRANCH_PROJECT_ID_SECRET_KEYS,
  BUILDER_CONNECT_ATTEMPT_PARAM,
  BUILDER_CONNECT_STATE_COOKIE,
  BUILDER_ENV_KEYS,
  BUILDER_OPENER_PARAM,
  BUILDER_RELAY_FLOW_HEADER,
  BUILDER_RELAY_SIGNATURE_HEADER,
  BUILDER_RELAY_STATE_PARAM,
  BUILDER_RELAY_TIMESTAMP_HEADER,
  appendBuilderConnectToken,
  appendBuilderConnectStateCookie,
  builderConnectTrackingProperties,
  BUILDER_UPSTREAM_FAILURE_STATUS,
  createBuilderConnectState,
  createBuilderBrowserCallbackErrorPage,
  createBuilderBrowserCallbackPage,
  createBuilderRelayRequest,
  getBuilderConnectCallbackOriginFromUrl,
  getBuilderConnectTrackingParams,
  getBuilderBrowserOriginForEvent,
  getBuilderBrowserStatusForEvent,
  BuilderAccountProvisioningError,
  classifyBuilderProvisioningFailure,
  isBuilderAccountAlreadyExistsError,
  isBuilderAccountProvisioningEnabled,
  isBuilderConnectCallbackUrlAllowed,
  isSignedBuilderConnectState,
  normalizeBuilderAgentContext,
  parseBuilderConnectStateCookie,
  provisionBuilderAccount,
  resolveBuilderBranchProjectId,
  resolveBuilderHandoffProjectId,
  resolveBuilderConnectCallbackUrl,
  resolveBuilderConnectCallbackState,
  resolveBuilderPreviewRelayParentOrigin,
  removeBuilderConnectStateCookie,
  runBuilderAgent,
  sendBuilderPopupErrorPage,
  verifyBuilderRelayRequest,
  verifyBuilderPreviewRelayStateForCallback,
  verifyBuilderConnectTokenAndGetOwner,
  signBuilderProvisioningToken,
  verifyBuilderProvisioningToken,
  withBuilderConnectTrackingParams,
  type BuilderConnectTrackingParams,
  type BuilderRelayCredentials,
  type BuilderPreviewRelayState,
} from "./builder-browser.js";
import { BUILDER_CREDENTIAL_KEYS } from "./builder-credential-keys.js";
import { createBuilderDesktopMessagesHandler } from "./builder-desktop-messages-route.js";
import {
  BUILDER_OAUTH_SCOPE,
  builderOAuthScopeFor,
  canRoleConnectPersonalBuilder,
  deleteBuilderOAuthSession,
  exchangeBuilderOAuthAuthorization,
  getBuilderOAuthGrants,
  getBuilderOAuthStoredScope,
  hasUsableBuilderOAuthSessionForReadiness,
  hasStoredBuilderOAuthGrant,
  isBuilderOrgManagerRole,
  isPersonalBuilderGrantAllowed,
  saveBuilderOAuthCredentials,
  startBuilderOAuthAuthorization,
  type BuilderConnectionScope,
  type BuilderOAuthGrantSummary,
  type BuilderOAuthPendingFlow,
  type BuilderOAuthScope,
} from "./builder-oauth.js";
import { captureError, registerErrorCaptureProvider } from "./capture-error.js";
import {
  createChatGPTSubscriptionOAuthCallbackHandler,
  createChatGPTSubscriptionOAuthStartHandler,
} from "./chatgpt-subscription-oauth.js";
import { getClientIp } from "./client-ip.js";
import {
  resolveCoreRoutesMcpOptions,
  type CoreRoutesMcpOptions,
  type ResolvedCoreRoutesMcp,
} from "./core-routes/mcp-connect-options.js";
import {
  getAllowedCorsOrigin,
  readCorsAllowedOrigins,
} from "./cors-origins.js";
import type { EnvKeyConfig } from "./create-server.js";
import {
  assertCredentialStoreReadable,
  CredentialStoreUnavailableError,
  builderCreditsRefusalStatus,
  getBuilderKeyConnections,
  hasCompletedAutomaticBuilderSignup,
  prefetchSecrets,
  resolveSecret,
  resolveSecretDetailed,
  resolveBuilderGatewayCredentialsDetailed,
  resolveBuilderPrivateKey,
  type BuilderCredentialLookupIdentity,
} from "./credential-provider.js";
import {
  decideCredentialWriteScope,
  type CredentialWriteRefusal,
} from "./credential-write-scope.js";
import {
  readDatabaseIdentity,
  resolveRunningAppIdentity,
  type DatabaseIdentityReadResult,
} from "./database-identity.js";
import { probeDbPressure, type DbPressure } from "./db-pressure.js";
import {
  resolveDeployEnvironment,
  resolveServerRelease,
} from "./deploy-environment.js";
import { getMissingDeploySettings } from "./deploy-settings.js";
import { createEmbedStartRouteHandler } from "./embed-route.js";
import {
  BUILDER_SIGNUP_EXPERIMENT_PATH,
  awaitFrameworkReadyWithinDeadline,
  FRAMEWORK_AUTH_EARLY_PATHS,
  getH3App,
  type H3AppShim,
  awaitBootstrap,
  markDefaultPluginProvided,
  markFrameworkRoutesReadyBeforeBootstrap,
  trackPluginInit,
} from "./framework-request-handler.js";
import { createGatewayAccessCheckHandler } from "./gateway-access-check.js";
import {
  checkGoogleManagedCredential,
  checkGoogleSignInCredential,
} from "./google-credential-check.js";
import { getAppBasePath, getOrigin } from "./google-oauth.js";
import { createGoogleRealtimeSessionHandler } from "./google-realtime-session.js";
import {
  readBody,
  readBodyWithSizeLimit,
  DEFAULT_UPLOAD_MAX_FILE_BYTES,
  isAllowedUploadMimeType,
} from "./h3-helpers.js";
import { handleIdentitySso } from "./identity-sso.js";
import { isLocalDevLoopbackRequest } from "./local-dev-identity.js";
import { isDirectLoopbackRequest } from "./loopback.js";
import { createOpenRouteHandler } from "./open-route.js";
import {
  PERSONAL_PROVIDER_KEYS_RESTRICTED_ERROR_CODE,
  PERSONAL_PROVIDER_KEYS_RESTRICTED_MESSAGE,
  readOrgMemberRole,
} from "./personal-provider-key-policy.js";
import {
  createPollEventsHandler,
  validateSseMaxDurationMs,
} from "./poll-events.js";
import { createPollHandler } from "./poll.js";
import {
  everyRequest,
  privilegedRequestRefusal,
  privilegedRouteHandler,
  privilegedSessionRefusal,
} from "./privileged-operation.js";
import {
  isHostedRealtimeTransport,
  realtimeRegistrationUnavailable,
} from "./realtime-registration.js";
import {
  createRealtimeTokenHandler,
  resolveActiveRealtimeChannel,
} from "./realtime-token.js";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
  hasRequestContext,
  runWithRequestContext,
} from "./request-context.js";
import { isSameOriginRequest } from "./request-origin.js";
import { loadRequiredEnv } from "./required-env-config.js";
import { startSandboxExecutionSweep } from "./sandbox-execution-sweep.js";
import {
  findUnsupportedScopedKeyNames,
  saveKeyValuesToScopedSecrets,
  ScopedKeyStorageError,
  type ScopedKeySaveRequestScope,
} from "./scoped-key-storage.js";
import {
  isSessionResolutionUnavailable,
  sessionResolutionUnavailableError,
} from "./session-resolution-unavailable.js";
import { createSpeakHandler } from "./speak.js";
import { withoutSharedCacheWhenCookiesStaged } from "./staged-cookie-cache-guard.js";
import { shouldDisableInProcessSweeps } from "./sweep-runtime.js";
import { createTranscribeVoiceHandler } from "./transcribe-voice.js";
import { mountUiActionCapabilityRoute } from "./ui-action-capability.js";
import { createVoiceProvidersStatusHandler } from "./voice-providers-status.js";
import {
  createWorkspaceProviderOAuthHandler,
  WORKSPACE_PROVIDER_OAUTH_PROVIDERS,
} from "./workspace-provider-oauth.js";

/**
 * The base path prefix for all framework-level routes.
 * All agent-native core routes live under this namespace to avoid
 * collisions with template-specific `/api/*` routes.
 */
export const FRAMEWORK_ROUTE_PREFIX = "/_agent-native";
export const FRAMEWORK_EVENTS_ROUTE = `${FRAMEWORK_ROUTE_PREFIX}/events`;
export const LEGACY_FRAMEWORK_EVENTS_ROUTE = `${FRAMEWORK_ROUTE_PREFIX}/poll-events`;

function requestAgentEngineStatusDeps(): AgentEngineStatusDeps<AgentEngineEntry> {
  const credentialIdentity: BuilderCredentialLookupIdentity = {
    userEmail: getRequestUserEmail(),
    orgId: getRequestOrgId(),
  };
  let builderConnectionPromise: Promise<boolean> | undefined;
  const hasBuilderConnectionCandidate = () => {
    builderConnectionPromise ??= (async () => {
      if (
        credentialIdentity.userEmail &&
        isBuilderChatSetupReady({
          oauthSessionUsable: await hasUsableBuilderOAuthSessionForReadiness(
            credentialIdentity.userEmail,
            credentialIdentity.orgId,
          ),
        })
      ) {
        return true;
      }
      const credentials =
        await resolveBuilderGatewayCredentialsDetailed(credentialIdentity);
      assertCredentialStoreReadable(credentials);
      if (
        isBuilderChatSetupReady({
          privateKey: credentials.privateKey,
          publicKey: credentials.publicKey,
        })
      ) {
        return true;
      }
      return isBuilderChatSetupReady({
        legacyPrivateKey: await resolveBuilderPrivateKey(credentialIdentity),
      });
    })();
    return builderConnectionPromise;
  };
  let userSecretsEnginePromise: Promise<AgentEngineEntry | null> | undefined;
  const detectFromUserSecrets = () => {
    userSecretsEnginePromise ??= detectEngineFromUserSecrets(
      credentialIdentity,
      { isBuilderConnectionUsable: hasBuilderConnectionCandidate },
    );
    return userSecretsEnginePromise;
  };

  return {
    readAppDefault: async () => {
      const app = getAppConfig().app;
      const appId = normalizeAgentAppModelDefaultAppId(
        app.id ?? app.template ?? app.slug,
      );
      if (!appId) return null;
      const settings = await readAgentAppModelDefaultSettings(
        {
          userEmail: getRequestUserEmail(),
          orgId: getRequestOrgId(),
          ...(getRequestContext()?.orgScope === "personal"
            ? { orgScope: "personal" as const }
            : {}),
        },
        appId,
      );
      return settings.engine && settings.model
        ? { engine: settings.engine, model: settings.model }
        : null;
    },
    readStoredEngine: async () =>
      (await readDefaultAgentEngineSetting()) as {
        engine?: string;
        model?: string;
      } | null,
    readOpenAiBaseUrlConfigured: async () => {
      const resolved = await resolveSecretDetailed(OPENAI_BASE_URL_ENV_VAR);
      assertCredentialStoreReadable(resolved);
      return Boolean(resolved.value?.trim());
    },
    isStoredEngineUsable: (stored, entry) =>
      entry.name === "builder"
        ? hasBuilderConnectionCandidate()
        : isStoredEngineUsableForRequest(stored, entry, {
            credentialIdentity,
          }),
    detectFromUserSecrets,
    detectFromEnv: detectEngineFromEnvForRequest,
  };
}

/**
 * Resolve the identity the status answer depends on. Both lookups memoize per
 * request inside their own helpers, so repeating them here stays cheap.
 */
export async function resolveAgentEngineStatusIdentity(
  event: H3Event,
): Promise<{
  userEmail: string | undefined;
  orgId: string | undefined;
  orgScope?: "personal";
}> {
  const session = await getSession(event);
  const userEmail = session?.email;
  if (!userEmail) return { userEmail: undefined, orgId: undefined };
  try {
    const orgCtx = await getOrgContext(event);
    if (orgCtx.orgId) return { userEmail, orgId: orgCtx.orgId };
    if (hasOrgScopeResolutionUnavailable(event)) {
      return { userEmail, orgId: undefined };
    }
    if (orgCtx.email.trim().toLowerCase() === userEmail.trim().toLowerCase()) {
      return { userEmail, orgId: undefined, orgScope: "personal" };
    }
    const scope = await resolveOrgScopeForEmail(userEmail);
    if (scope.status === "organization") {
      return { userEmail, orgId: scope.orgId };
    }
    return scope.status === "personal"
      ? { userEmail, orgId: undefined, orgScope: "personal" }
      : { userEmail, orgId: undefined };
  } catch (error) {
    /* org module not present in this template */
    if (!isMissingOrganizationTableError(error)) throw error;
    return { userEmail, orgId: undefined };
  }
}

async function resolveAgentRouteRequestContext(
  event: H3Event,
  userEmail: string,
): Promise<{ userEmail: string; orgId?: string; orgScope?: "personal" }> {
  const ownerContext = await resolveAgentRunOwnerContext(event);
  const { orgId, orgScope } = await resolveAgentRunOrgScope({
    event,
    ownerContext,
  });
  return {
    userEmail,
    ...(orgId ? { orgId } : {}),
    ...(orgScope ? { orgScope } : {}),
  };
}

/**
 * Shared Builder grants stay org-scoped, but connect initiation can come from
 * any authenticated member. Revocation still needs owner/admin authority.
 * Capture the org id at connect start so the grant is stored under the org
 * that was authorized, not one re-resolved after the OAuth round trip.
 */
export async function resolveBuilderOrgMutation(
  event: H3Event,
  options: { allowMemberInitiation?: boolean } = {},
): Promise<{
  orgId: string | null;
  role: string | null;
  deny: string | null;
  whoCanFix?: CredentialFixer;
}> {
  const orgCtx = await getOrgContext(event);
  const orgId = orgCtx.orgId ?? null;
  const role = orgCtx.role ?? null;
  if (options.allowMemberInitiation) {
    if (orgId) return { orgId, role, deny: null };
    // No session email means this window never saw the app's sign-in cookie:
    // a Builder preview or embedded browser whose connect popup proved its
    // owner only with the signed connect token. The OAuth callback needs that
    // cookie too, so the fix is the app's own tab, not an org invite.
    return {
      orgId,
      role,
      deny: orgCtx.email
        ? BUILDER_CONNECT_NEEDS_ORGANIZATION
        : BUILDER_CONNECT_SESSION_NOT_SHARED,
      whoCanFix: "self",
    };
  }
  if (role !== "owner" && role !== "admin") {
    return { orgId, role, deny: BUILDER_ORG_CONNECTION_DENIED };
  }
  return { orgId, role, deny: null };
}

const BUILDER_ORG_CONNECTION_DENIED =
  "Only an organization owner or admin can change the shared Builder connection.";
export const BUILDER_CONNECT_NEEDS_ORGANIZATION =
  "Builder.io access is managed through an organization. Switch to one you belong to, or ask an organization owner or admin to invite you, then set up Builder.io again.";
export const BUILDER_CONNECT_SESSION_NOT_SHARED =
  "This window can't see your sign-in, which happens in previews and embedded browsers. Open the app in its own browser tab, sign in, then set up Builder.io there.";
export const BUILDER_ORG_ALREADY_CONNECTED =
  "Your organization already has a Builder.io connection, and a new account would take its place. An organization owner or admin can sign in to Builder.io again in Settings.";
export const BUILDER_ORG_RECONNECT_BY_LOGIN =
  "Your organization already has a Builder.io account. Sign in to Builder.io to use it.";

/** Query/body field naming which Builder.io connection a request targets. */
export const BUILDER_CONNECTION_SCOPE_PARAM = "scope";

/**
 * `null` means the caller named no connection: connect then decides custody
 * by role and disconnect removes the first stored grant, as older clients
 * expect. Anything else that isn't a known scope is refused, never guessed.
 */
export function parseBuilderConnectionScope(
  value: unknown,
): BuilderConnectionScope | null | "invalid" {
  if (value === undefined || value === null || value === "") return null;
  return value === "org" || value === "personal" ? value : "invalid";
}

const BUILDER_PERSONAL_CONNECTION_DENIED =
  "Owners and admins set up Builder.io for the organization.";
const BUILDER_CONNECTION_MEMBERSHIP_ENDED =
  "You're no longer a member of the organization this Builder.io setup started in. Start it again from Settings.";

/**
 * Who may start a connect for the named Builder.io connection. The org
 * connection needs owner/admin; a personal one is for members only, and only
 * while the org allows personal grants.
 */
export async function resolveBuilderConnectAuthorization(
  event: H3Event,
  ownerEmail: string,
  scope: BuilderConnectionScope | null,
): Promise<{ orgId: string | null; role: string | null; deny: string | null }> {
  const member = await resolveBuilderOrgMutation(event, {
    allowMemberInitiation: true,
  });
  if (member.deny || scope === null) return member;
  if (scope === "org") {
    return isBuilderOrgManagerRole(member.role)
      ? member
      : { ...member, deny: BUILDER_ORG_CONNECTION_DENIED };
  }
  if (!canRoleConnectPersonalBuilder(member.role)) {
    return { ...member, deny: BUILDER_PERSONAL_CONNECTION_DENIED };
  }
  if (
    !(await isPersonalBuilderGrantAllowed({
      ownerEmail,
      orgId: member.orgId,
    }))
  ) {
    return {
      ...member,
      deny: PERSONAL_PROVIDER_KEYS_RESTRICTED_MESSAGE,
    };
  }
  return member;
}

/**
 * A connect that names no connection lands as a personal grant for anyone who
 * isn't an owner or admin, so it is refused while personal keys are
 * restricted. Returns the refusal, or null.
 */
export async function resolveScopelessBuilderConnectRestriction(
  event: H3Event,
  ownerEmail: string,
): Promise<string | null> {
  const member = await resolveBuilderOrgMutation(event, {
    allowMemberInitiation: true,
  });
  if (!member.orgId || isBuilderOrgManagerRole(member.role)) return null;
  return (await isPersonalBuilderGrantAllowed({
    ownerEmail,
    orgId: member.orgId,
  }))
    ? null
    : PERSONAL_PROVIDER_KEYS_RESTRICTED_MESSAGE;
}

/**
 * Decide custody when the OAuth callback lands, from the connector's role *now*
 * in the organization the flow started in. The start-time role only records
 * intent: a promotion, a demotion, or switching the active organization during
 * the OAuth round trip must not land a grant the connector can no longer hold.
 * An owner or admin connects for the organization and never personally, since
 * a personal grant would shadow the org's connection for them; anyone else
 * connects personally only while the org allows personal grants. A flow that
 * started in an organization the connector has since left is refused outright:
 * the policy check doesn't look at membership, so falling through to a personal
 * grant would hand a removed member a working connection.
 */
export function resolveBuilderCallbackWrite(input: {
  requestedScope: BuilderConnectionScope | null;
  pendingOrgId: string | null;
  /** The connector's current role in `pendingOrgId`, or null when not a member. */
  currentRole: string | null;
  /** Whether the org's policy allows this connector a personal grant. */
  personalAllowed: boolean;
}): { scope?: BuilderOAuthScope; role: string | null } | { deny: string } {
  if (input.pendingOrgId !== null && input.currentRole === null) {
    return { deny: BUILDER_CONNECTION_MEMBERSHIP_ENDED };
  }
  const decision = decideCredentialWriteScope({
    action: "connect",
    role: input.currentRole,
    orgId: input.pendingOrgId,
    requestedScope: input.requestedScope,
    personalAllowed: input.personalAllowed,
  });
  if ("refuse" in decision) {
    return { deny: BUILDER_WRITE_REFUSALS[decision.refuse] };
  }
  const role = decision.scope === "org" ? input.currentRole : null;
  return input.requestedScope
    ? { scope: builderOAuthScopeFor(decision.scope), role }
    : { role };
}

const BUILDER_WRITE_REFUSALS: Record<CredentialWriteRefusal, string> = {
  org_admin_required: BUILDER_ORG_CONNECTION_DENIED,
  managers_write_for_org: BUILDER_PERSONAL_CONNECTION_DENIED,
  personal_restricted: PERSONAL_PROVIDER_KEYS_RESTRICTED_MESSAGE,
  org_already_connected: BUILDER_ORG_ALREADY_CONNECTED,
  org_reconnect_by_login: BUILDER_ORG_RECONNECT_BY_LOGIN,
};

/**
 * Where a new Builder.io account from account activation is stored, or why it
 * is refused (see `decideCredentialWriteScope`). The connect route has already
 * refused a personal write the org's policy restricts.
 */
export function resolveBuilderActivationWrite(input: {
  requestedScope: BuilderConnectionScope | null;
  orgId: string | null;
  role: string | null;
  /** The org already holds a Builder.io grant or key pair. */
  orgConnected: boolean;
}):
  | { orgId: string; role: string }
  | null
  | { deny: string; code: "account_exists" | "not_permitted" } {
  const decision = decideCredentialWriteScope({
    action: "activate",
    role: input.role,
    orgId: input.orgId,
    requestedScope: input.requestedScope,
    personalAllowed: true,
    orgConnected: input.orgConnected,
  });
  if ("refuse" in decision) {
    return {
      deny: BUILDER_WRITE_REFUSALS[decision.refuse],
      // `account_exists` turns the connect popover into "Log in", the OAuth
      // reconnect that rewrites the org's expired or revoked grant.
      code:
        decision.refuse === "org_reconnect_by_login"
          ? "account_exists"
          : "not_permitted",
    };
  }
  return decision.scope === "org" && input.orgId && input.role
    ? { orgId: input.orgId, role: input.role }
    : null;
}

/**
 * Whether account activation may provision a new Builder.io account, and where
 * it is stored. Decided before provisioning, so a refused activation never
 * leaves an orphaned account behind.
 */
export async function decideBuilderActivation(
  event: H3Event,
  input: {
    ownerEmail: string;
    requestedScope: BuilderConnectionScope | null;
    /** The membership a named-scope connect already resolved. */
    member?: { orgId: string | null; role: string | null; deny: string | null };
  },
  hasOrgConnection: typeof hasBuilderOrgConnection = hasBuilderOrgConnection,
): Promise<
  | { write: { orgId: string; role: string } | null }
  | {
      refuse: { status: number; message: string; reason: string; code: string };
    }
> {
  const member =
    input.member ??
    (await resolveBuilderOrgMutation(event, { allowMemberInitiation: true }));
  const write = resolveBuilderActivationWrite({
    requestedScope: input.requestedScope,
    orgId: member.orgId,
    role: member.role,
    orgConnected: member.orgId
      ? await hasOrgConnection(input.ownerEmail, member.orgId)
      : false,
  });
  return write && "deny" in write
    ? {
        refuse: {
          status: 409,
          message: write.deny,
          reason: "activation_refused",
          code: write.code,
        },
      }
    : { write };
}

async function hasBuilderOrgConnection(
  ownerEmail: string,
  orgId: string,
): Promise<boolean> {
  const [oauth, keys] = await Promise.all([
    getBuilderOAuthGrants(ownerEmail, orgId),
    getBuilderKeyConnections(ownerEmail, orgId),
  ]);
  return Boolean(oauth.org || keys.org);
}

export type BuilderEffectiveConnection =
  | "personal"
  | "org"
  | "workspace"
  | "env";

export function builderEffectiveConnectionFor(
  source: "user" | "org" | "workspace" | "env" | null | undefined,
): BuilderEffectiveConnection | null {
  if (source === "user") return "personal";
  return source ?? null;
}

export function hasUsableBuilderCredentialPair(credentials: {
  privateKey: string | null;
  publicKey: string | null;
  lookupFailed: boolean;
}): credentials is {
  privateKey: string;
  publicKey: string;
  lookupFailed: false;
} {
  return (
    !credentials.lookupFailed &&
    Boolean(credentials.privateKey && credentials.publicKey)
  );
}

/**
 * How a Builder.io connection is held. Account activation and older connect
 * flows store a key pair instead of an OAuth grant, and that pair is just as
 * much the org's or the member's connection.
 */
export type BuilderConnectionKind = "oauth" | "keys";

export type BuilderConnectionGrant = BuilderOAuthGrantSummary & {
  kind: BuilderConnectionKind;
};

export interface BuilderConnectionGrants {
  org?: BuilderConnectionGrant;
  personal?: BuilderConnectionGrant & {
    /** Stored, but the org's personal-key restriction keeps it unused. */
    restricted: boolean;
  };
}

export interface BuilderConnectionsStatus {
  /**
   * The caller's stored Builder.io connections, org and personal read
   * independently. `{}` means none exist; `null` means the credential store
   * could not be read.
   */
  grants: BuilderConnectionGrants | null;
  /**
   * Which connection this caller may connect or reconnect. Disconnecting the
   * org connection needs `org`; anyone may disconnect their own personal one.
   */
  canConnect: Record<BuilderConnectionScope, boolean>;
}

export interface BuilderConnectionsStatusDeps {
  getGrants: typeof getBuilderOAuthGrants;
  getKeyConnections: typeof getBuilderKeyConnections;
}

/**
 * An OAuth grant at a scope answers that scope's requests over a key pair
 * stored beside it, so it is the one reported.
 */
function mergeBuilderConnectionGrants(
  oauth: Awaited<ReturnType<typeof getBuilderOAuthGrants>>,
  keys: Awaited<ReturnType<typeof getBuilderKeyConnections>>,
  personalRestricted: boolean,
): BuilderConnectionGrants {
  const grants: BuilderConnectionGrants = {};
  if (oauth.org) grants.org = { ...oauth.org, kind: "oauth" };
  else if (keys.org) grants.org = { ...keys.org, kind: "keys" };
  if (oauth.personal) grants.personal = { ...oauth.personal, kind: "oauth" };
  else if (keys.personal) {
    grants.personal = {
      ...keys.personal,
      kind: "keys",
      restricted: personalRestricted,
    };
  }
  return grants;
}

export async function resolveBuilderConnectionsStatus(
  input: {
    ownerEmail: string | null | undefined;
    orgId: string | null;
    role: string | null;
  },
  deps: BuilderConnectionsStatusDeps = {
    getGrants: getBuilderOAuthGrants,
    getKeyConnections: getBuilderKeyConnections,
  },
): Promise<BuilderConnectionsStatus> {
  const ownerEmail = input.ownerEmail?.trim();
  if (!ownerEmail) {
    return { grants: {}, canConnect: { org: false, personal: false } };
  }
  const personalAllowed = await isPersonalBuilderGrantAllowed({
    ownerEmail,
    orgId: input.orgId,
  });
  let grants: BuilderConnectionGrants | null;
  try {
    const [oauth, keys] = await Promise.all([
      deps.getGrants(ownerEmail, input.orgId),
      deps.getKeyConnections(ownerEmail, input.orgId),
    ]);
    grants = mergeBuilderConnectionGrants(oauth, keys, !personalAllowed);
  } catch (error) {
    // coercion-ok: null is the documented "unreadable" value, distinct from {}.
    console.warn(
      "[builder-status] could not read Builder grants:",
      error instanceof Error ? error.message : error,
    );
    grants = null;
  }
  const hasOrg = Boolean(input.orgId);
  return {
    grants,
    canConnect: {
      org: hasOrg && isBuilderOrgManagerRole(input.role),
      personal:
        hasOrg && canRoleConnectPersonalBuilder(input.role) && personalAllowed,
    },
  };
}

export interface BuilderScopedDisconnectDeps {
  hasStoredGrant: typeof hasStoredBuilderOAuthGrant;
  deleteGrant: typeof deleteBuilderOAuthSession;
  /** Key pairs stored at each scope; throws when the store is unreadable. */
  getKeyConnections: typeof getBuilderKeyConnections;
  deleteLegacy: (
    email: string,
    options?: { orgId?: string | null; role?: string | null },
  ) => Promise<unknown>;
  recordAudit: typeof recordBuilderConnectionAudit;
}

const defaultScopedDisconnectDeps: BuilderScopedDisconnectDeps = {
  hasStoredGrant: hasStoredBuilderOAuthGrant,
  deleteGrant: deleteBuilderOAuthSession,
  getKeyConnections: getBuilderKeyConnections,
  deleteLegacy: async (email, options) => {
    const { deleteBuilderCredentials } =
      await import("./credential-provider.js");
    return deleteBuilderCredentials(email, options);
  },
  recordAudit: recordBuilderConnectionAudit,
};

/**
 * Disconnect exactly one Builder.io connection. The org connection needs an
 * owner/admin and removes the org grant plus any org-scoped legacy keys, which
 * would otherwise take over once the grant is gone. A personal disconnect
 * removes only the caller's own grant and keys, so members fall back to the
 * org's connection. A successful disconnect is recorded in the audit log at
 * the connection's scope.
 */
export async function disconnectBuilderConnectionAtScope(
  input: {
    email: string;
    orgId: string | null;
    role: string | null;
    scope: BuilderConnectionScope;
    attribution: AuditAttribution;
  },
  deps: BuilderScopedDisconnectDeps = defaultScopedDisconnectDeps,
): Promise<
  | {
      status: 200;
      body: {
        ok: true;
        scope: BuilderConnectionScope;
        remoteRevoked?: boolean;
        warning?: string;
      };
    }
  | { status: 403 | 409; body: { error: string } }
> {
  const { email, orgId, role, scope } = input;
  if (scope === "org" && (!orgId || !isBuilderOrgManagerRole(role))) {
    return { status: 403, body: { error: BUILDER_ORG_CONNECTION_DENIED } };
  }
  const oauthScope = builderOAuthScopeFor(scope);
  const hadGrant = await deps.hasStoredGrant(email, oauthScope, orgId);
  if (
    !hadGrant &&
    !(await deps.getKeyConnections(email, scope === "org" ? orgId : null))[
      scope
    ]
  ) {
    return {
      status: 409,
      body: {
        error:
          scope === "org"
            ? "No organization Builder.io connection was found."
            : "No personal Builder.io connection was found.",
      },
    };
  }
  const oauthResult = hadGrant
    ? await deps.deleteGrant(email, oauthScope, orgId)
    : null;
  await deps.deleteLegacy(email, scope === "org" ? { orgId, role } : undefined);
  await deps.recordAudit({
    connected: false,
    ownerEmail: email,
    orgId,
    scope: oauthScope,
    attribution: input.attribution,
  });
  return {
    status: 200,
    body: {
      ok: true,
      scope,
      remoteRevoked: oauthResult ? oauthResult.remoteRevoked : undefined,
      warning:
        oauthResult && !oauthResult.remoteRevoked
          ? "Local Builder access was removed, but remote revocation could not be confirmed."
          : undefined,
    },
  };
}

export function getFrameworkEnvKeys(): EnvKeyConfig[] {
  return [
    {
      key: "ENABLE_BUILDER",
      label: "Enable Builder.io features",
      secret: false,
    },
    {
      key: "AGENT_ENGINE_PREFER_BYO_KEY",
      label:
        "Prefer BYO LLM key over Builder gateway (default: false — gateway wins)",
      secret: false,
    },
    {
      key: "RESEND_API_KEY",
      label: "Resend API key",
      helpText:
        "Enables transactional email, including password resets, invitations, share notifications, and dashboard reports.",
    },
    {
      key: "SENDGRID_API_KEY",
      label: "SendGrid API key",
      helpText:
        "Enables transactional email, including password resets, invitations, share notifications, and dashboard reports.",
    },
    {
      key: "EMAIL_FROM",
      label: "Email from address",
      helpText:
        "Sender address for transactional email. Required when using SendGrid.",
      secret: false,
    },
    ...Object.values(PROVIDER_ENV_META).map(({ envVar, label }) => ({
      key: envVar,
      label,
    })),
  ];
}

/** Result of the `/_agent-native/health` liveness + DB-warmup probe. */
/**
 * Deliberately generous: a genuinely cold Neon compute can take seconds to
 * accept its first connection, and reporting a slow-but-working database as
 * timed out would flap. This is a ceiling on hanging, not a latency budget.
 */
const DB_HEALTH_PROBE_DEADLINE_MS = 5_000;

export interface DbHealthProbeResult {
  /** The serverless function is live and served the request. */
  ok: true;
  /** Database + optional schema readiness for stricter production monitors. */
  ready: boolean;
  /** A trivial `SELECT 1` reached the database (false = no DB or unreachable). */
  db: boolean;
  /**
   * The probe hit its deadline instead of answering. Reported SEPARATELY from
   * `db: false`, because "the database said no" and "the database never
   * replied" are different failures and folding them together is exactly the
   * coercion this repo bans — a monitor cannot tell an app with no database
   * from one whose database is hanging.
   */
  dbTimedOut?: boolean;
  /** Round-trip time of the probe in milliseconds. */
  ms: number;
  /** Redacted database routing details useful for deploy/runtime checks. */
  database: {
    configured: boolean;
    source: string;
    urlHash?: string;
    /** Pooler-agnostic identity of the physical database — see getDatabaseRuntimeFingerprint(). */
    fingerprint?: string;
    appName?: string;
    netlifyDatabaseUrlConfigured: boolean;
    /**
     * Which app first recorded owning this database (the `beta.<app>`/`<app>`
     * pair share one). Present only when `db` is true — the read reuses the
     * connection the `SELECT 1` above just confirmed. `"timeout"` is its own
     * state distinct from `"unreadable"`: a hung read must never be reported
     * as "nothing recorded".
     */
    identity?: DatabaseIdentityReadResult | { state: "timeout" };
    /**
     * True only when `identity.state === "recorded"` and the recorded app
     * differs from the app running this probe. Every other identity state
     * reports `false` — "not confirmed mismatched", never "confirmed
     * matching".
     */
    identityMismatch?: boolean;
    /**
     * What this runtime believes its own app is (`app.slug ?? app.id`), or
     * `null` when the bundle cannot derive one. A null here is why a
     * mismatch cannot be claimed, and is itself a finding worth reading.
     */
    runningApp?: string | null;
  };
  /**
   * Hosted-realtime wiring, so a deploy can be verified without signing in.
   *
   * Registration is otherwise lazy behind the session-gated token mint, which
   * made "is this deploy actually on the gateway?" unanswerable until a real
   * user showed up. Resolving it here answers that with a curl — and, because
   * resolution registers on a miss, performs the registration too, the same way
   * this probe already warms a cold database.
   */
  realtime: {
    /** `"hosted"` only when the transport env var is set. */
    transport: "hosted" | "local";
    /** A channel resolved — injected by the pipeline, or self-registered. */
    registered: boolean;
    /**
     * First 8 chars of a SHA-256 of the channel id. This endpoint is public and
     * the channel id is half the gateway's auth story, so it is fingerprinted
     * rather than published — enough to tell two deploys apart or confirm a
     * rotation, useless for connecting. Mirrors `database.urlHash`.
     */
    channelHash?: string;
    /**
     * Resolution FAILED, reported separately from `registered: false`. On a
     * diagnostic endpoint the difference is the whole point: "this deploy has
     * no channel" and "we could not find out" send you to different places.
     * Same split as `dbTimedOut` above.
     */
    unavailable?: true;
  };
  /** Optional metadata-only schema compatibility check. */
  schema?: DatabaseSchemaHealthResult;
  /**
   * Optional `pg_stat_activity` pressure counters. Present only when asked for,
   * and shaped so "could not measure" cannot be read as "nothing wrong".
   */
  pressure?: DbPressure;
}

/**
 * Run a trivial `SELECT 1` to confirm the database is reachable and, as a side
 * effect, keep a scale-to-zero serverless database (e.g. Neon) warm. Touching
 * the DB on a schedule prevents the multi-second cold-start that otherwise
 * stalls the next real user request.
 *
 * Always resolves: an app with no database (or a momentarily unreachable one)
 * is still live, so the probe reports `db: false` rather than throwing. The
 * `exec` parameter is injectable purely for tests.
 */
/**
 * Never throws and never blocks the probe: a gateway that is slow or refusing
 * must not make an app look unhealthy.
 *
 * `resolveActiveRealtimeChannel` is the one shared discriminator (see its
 * doc). Using anything looser here is not a cosmetic difference — resolution
 * REGISTERS on a miss, so a probe that fell back on half the rule would have
 * one anonymous curl of this public endpoint POST a pipeline app's database
 * credential to the gateway and start a duplicate channel tailing a database
 * Builder already tails.
 *
 * The network call bounds itself (4s abort, memo, single-flight, failure
 * backoff), but the DB reads on the way to it do not — hence the deadline the
 * caller wraps this in.
 */
async function resolveRealtimeHealth(): Promise<
  DbHealthProbeResult["realtime"]
> {
  const transport = isHostedRealtimeTransport() ? "hosted" : "local";
  if (transport === "local") return { transport, registered: false };
  let channelId: string | undefined;
  try {
    channelId = (await resolveActiveRealtimeChannel())?.projectId;
  } catch {
    return { transport, registered: false, unavailable: true };
  }
  if (!channelId) {
    // Self-registration fails soft to `null`, so the absence of a channel does
    // not say which kind of absence it is. Ask: a gateway we could not reach
    // is `unavailable`, an org that is not in the rollout is simply not
    // registered, and this endpoint exists to tell an operator which.
    return realtimeRegistrationUnavailable()
      ? { transport, registered: false, unavailable: true }
      : { transport, registered: false };
  }
  return {
    transport,
    registered: true,
    channelHash: createHash("sha256")
      .update(channelId)
      .digest("hex")
      .slice(0, 8),
  };
}

/**
 * Resolve `promise`, or `onTimeout` if it has not settled by the probe
 * deadline. The timer is always cleared: a pending one keeps a serverless
 * function alive past its response.
 */
async function withHealthDeadline<T>(
  promise: Promise<T>,
  onTimeout: T,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise.catch(() => onTimeout),
      new Promise<T>((resolve) => {
        timer = setTimeout(
          () => resolve(onTimeout),
          DB_HEALTH_PROBE_DEADLINE_MS,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function runDbHealthProbe(
  exec: () => { execute: (sql: string) => Promise<unknown> } = getDbExec,
  options: { schema?: boolean; pressure?: boolean } = {},
): Promise<DbHealthProbeResult> {
  const startedAt = Date.now();
  let db = false;
  let trivialQueryMs: number | undefined;
  let schema: DatabaseSchemaHealthResult | undefined;
  const dbExec = exec();
  let dbTimedOut = false;
  // Started BEFORE the DB probe, not awaited after it. Both read the database,
  // so running them in series charged every health check the realtime path's
  // whole latency — up to a 4s gateway POST on a cold isolate — for nothing.
  const realtimeProbe = resolveRealtimeHealth();
  try {
    // An UNBOUNDED await here is what took the docs site down: the health route
    // hung for 20-40s until the CDN returned 502, the keep-warm cron failed
    // every minute, and the function stayed permanently cold — a ~10x penalty
    // on every cache miss. This function's own contract says "Always
    // resolves"; without a deadline it did not.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error("db probe deadline")),
        DB_HEALTH_PROBE_DEADLINE_MS,
      );
    });
    try {
      const trivialQueryStartedAt = Date.now();
      await Promise.race([dbExec.execute("SELECT 1"), deadline]);
      db = true;
      trivialQueryMs = Date.now() - trivialQueryStartedAt;
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch (err) {
    // Live even when the DB is unreachable or the app has no database.
    dbTimedOut = (err as Error)?.message === "db probe deadline";
  }
  if (db && options.schema) {
    schema = await runDatabaseSchemaHealthCheck({
      exec: dbExec as ReturnType<typeof getDbExec>,
      // D210: `?schema=1` is the publish step's read-back, so it carries the
      // migration ledgers too. Opt-in only — the plain health poll stays cheap.
      migrations: true,
    });
  }
  // Same bounded-read pattern as the `SELECT 1` above, and reuses this exact
  // connection rather than letting the settings store open its own — the
  // whole reason a mispointed database went unnoticed for 12 days is that
  // nothing reads this on the hot path. `"timeout"` is its own state,
  // returned distinctly from `withHealthDeadline`'s fallback below: a hung
  // read must never be reported as "nothing recorded".
  let identity: DatabaseIdentityReadResult | { state: "timeout" } | undefined;
  let identityMismatch: boolean | undefined;
  let runningApp: string | null | undefined;
  if (db) {
    identity = await withHealthDeadline<
      DatabaseIdentityReadResult | { state: "timeout" }
    >(
      readDatabaseIdentity(dbExec as DbExec).catch(
        (err): DatabaseIdentityReadResult => ({
          state: "unreadable",
          error: err instanceof Error ? err.message : String(err),
        }),
      ),
      { state: "timeout" as const },
    );
    // Only "recorded" can ever prove a mismatch — the other three states mean
    // the check couldn't confirm one, not that it confirmed there wasn't.
    // And only a KNOWN running identity can disagree with the recorded one:
    // a hosted bundle that cannot derive its own slug/id must report the gap
    // (`runningApp: null`), not a mismatch that blocks every production
    // cutover — which is exactly what the first crm promotion did.
    runningApp = resolveRunningAppIdentity();
    identityMismatch =
      identity.state === "recorded" &&
      runningApp !== null &&
      identity.app !== runningApp;
  }
  const database = getDatabaseRuntimeFingerprint();
  // Reuse the liveness timing, which can include connection acquisition and
  // network latency as well as database execution.
  let pressure: DbPressure | undefined;
  if (options.pressure) {
    pressure = db
      ? await probeDbPressure(dbExec, { trivialQueryMs })
      : { measured: false, reason: "database unreachable" };
  }
  // Same deadline, same reason as the `SELECT 1` above. `resolveRealtimeHealth`
  // reaches the gateway through the app's own database (the project-id lookup
  // and the stored-registration read), and those reads have no bound of their
  // own: against a black-holed Postgres the probe would time out on SELECT 1
  // and then hang here on the same dead pool — reintroducing the unbounded
  // /health await documented above, one layer down.
  const realtime = await withHealthDeadline(realtimeProbe, {
    transport: isHostedRealtimeTransport() ? "hosted" : "local",
    registered: false,
    unavailable: true,
  });
  return {
    ok: true,
    ready: db && (!schema || schema.ok),
    db,
    ...(dbTimedOut ? { dbTimedOut: true } : {}),
    ms: Date.now() - startedAt,
    realtime,
    database: {
      configured: database.configured,
      source: database.source,
      urlHash: database.urlHash,
      fingerprint: database.fingerprint,
      appName: database.appName,
      netlifyDatabaseUrlConfigured: database.netlifyDatabaseUrlConfigured,
      ...(identity ? { identity, identityMismatch, runningApp } : {}),
    },
    ...(schema ? { schema } : {}),
    ...(pressure ? { pressure } : {}),
  };
}
const DEFAULT_BUILDER_WAITLIST_FORM_ID = "DYTHuM0jlV";
const DEFAULT_BUILDER_WAITLIST_FORMS_ORIGIN = "https://forms.agent-native.com";
const BUILDER_WAITLIST_FORM_SOURCE = "connect_builder_card";
const BUILDER_WAITLIST_DEFAULT_USE_CASE = "builder_agent_background_coding";
const BUILDER_WAITLIST_USE_CASES = new Set([
  BUILDER_WAITLIST_DEFAULT_USE_CASE,
  "design_publish_app",
  "docs_build_online_waitlist",
  "docs_edit_online_waitlist",
]);
const BUILDER_WAITLIST_USE_CASE_GROUPS = new Map([
  ["design_make_real_waitlist", "design_publish_app"],
  ["design_more_apps_waitlist", "design_publish_app"],
  ["design_more_credits_waitlist", "design_publish_app"],
  ["design_system_workflows_waitlist", "design_publish_app"],
  ["design_system_waitlist", "design_publish_app"],
]);
const BUILDER_WAITLIST_FORM_TIMEOUT_MS = 8000;
const BUILDER_WAITLIST_TEXT_LIMIT = 4000;
const BUILDER_WAITLIST_RATE_LIMIT_WINDOW_MS = 60_000;
const BUILDER_WAITLIST_RATE_LIMIT_MAX = 5;
const builderWaitlistRateLimitHits = new Map<
  string,
  { count: number; resetAt: number }
>();

interface BuilderWaitlistFormTarget {
  formId: string;
  formsOrigin: string;
}

export interface BuilderWaitlistBody {
  email?: unknown;
  prompt?: unknown;
  orgName?: unknown;
  appUrl?: unknown;
  pageUrl?: unknown;
  source?: unknown;
  template?: unknown;
  useCase?: unknown;
}

export function resolveFrameworkSseRoutes(sseRoute?: string): string[] {
  return Array.from(
    new Set([
      sseRoute ?? FRAMEWORK_EVENTS_ROUTE,
      FRAMEWORK_EVENTS_ROUTE,
      LEGACY_FRAMEWORK_EVENTS_ROUTE,
    ]),
  );
}

export const BUILDER_STATUS_ROUTE_SUFFIXES = [
  "/builder/status",
  "/connection-status/builder",
] as const;

export const BUILDER_STATUS_LEGACY_CREDENTIAL_KEYS = [
  "BUILDER_PRIVATE_KEY",
  "BUILDER_CMS_PRIVATE_KEY",
] as const;

export function mountBuilderStatusRouteAliases<T>(
  mount: (path: string, handler: T) => void,
  prefix: string,
  handler: T,
): void {
  for (const routeSuffix of BUILDER_STATUS_ROUTE_SUFFIXES) {
    mount(`${prefix}${routeSuffix}`, handler);
  }
}

registerBuiltinEngines();

function cleanBuilderWaitlistText(
  value: unknown,
  maxLength = BUILDER_WAITLIST_TEXT_LIMIT,
): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLength);
}

function normalizeBuilderWaitlistUseCase(value: unknown): string {
  const useCase = cleanBuilderWaitlistText(value, 100);
  if (!useCase) return BUILDER_WAITLIST_DEFAULT_USE_CASE;
  if (BUILDER_WAITLIST_USE_CASES.has(useCase)) return useCase;

  // The published waitlist form validates this select against its own option
  // list. Keep new Design entry points in the existing Design category; their
  // exact surfaces remain in the text `source` field.
  return (
    BUILDER_WAITLIST_USE_CASE_GROUPS.get(useCase) ??
    BUILDER_WAITLIST_DEFAULT_USE_CASE
  );
}

function normalizeBuilderWaitlistTemplate(value: unknown): string | undefined {
  const template = cleanBuilderWaitlistText(value, 100);
  return template && /^[a-z0-9][a-z0-9-]{0,99}$/.test(template)
    ? template
    : undefined;
}

function isValidWaitlistEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export { isAnonymousWaitlistSessionEmail };

export function resolveWaitlistEmail(
  sessionEmail: string | undefined,
  bodyEmail: unknown,
): string | null {
  const provided = cleanBuilderWaitlistText(bodyEmail, 320);
  if (provided && isValidWaitlistEmail(provided)) return provided;
  if (sessionEmail && !isAnonymousWaitlistSessionEmail(sessionEmail)) {
    return sessionEmail;
  }
  return null;
}

function normalizeWaitlistRateLimitPart(value: string): string {
  return value.trim().toLowerCase();
}

function getBuilderWaitlistRateLimitKeys(
  event: H3Event,
  email: string,
): string[] {
  const clientIp = getClientIp(event);
  return [
    `email:${normalizeWaitlistRateLimitPart(email)}`,
    `ip:${normalizeWaitlistRateLimitPart(clientIp ?? "unknown")}`,
  ];
}

export function checkBuilderWaitlistRateLimit(
  event: H3Event,
  email: string,
  now = Date.now(),
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const keys = getBuilderWaitlistRateLimitKeys(event, email);
  let retryAfterMs = 0;

  for (const key of keys) {
    const entry = builderWaitlistRateLimitHits.get(key);
    if (!entry) continue;
    if (entry.resetAt <= now) {
      builderWaitlistRateLimitHits.delete(key);
      continue;
    }
    if (entry.count >= BUILDER_WAITLIST_RATE_LIMIT_MAX) {
      retryAfterMs = Math.max(retryAfterMs, entry.resetAt - now);
    }
  }

  if (retryAfterMs > 0) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }

  for (const key of keys) {
    const entry = builderWaitlistRateLimitHits.get(key);
    if (!entry || entry.resetAt <= now) {
      builderWaitlistRateLimitHits.set(key, {
        count: 1,
        resetAt: now + BUILDER_WAITLIST_RATE_LIMIT_WINDOW_MS,
      });
    } else {
      entry.count += 1;
    }
  }

  return { ok: true };
}

export function resetBuilderWaitlistRateLimitForTests() {
  builderWaitlistRateLimitHits.clear();
}

function normalizeHttpOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function isAgentNativeHostedRequest(event: H3Event): boolean {
  const hostname = getRequestURL(event).hostname.toLowerCase();
  return (
    hostname === "agent-native.com" || hostname.endsWith(".agent-native.com")
  );
}

export function resolveBuilderWaitlistFormTargetForRequest(
  event: H3Event,
): BuilderWaitlistFormTarget | null {
  if (process.env.AGENT_NATIVE_DISABLE_BUILDER_WAITLIST_FORM === "1") {
    return null;
  }

  const envFormId = process.env.AGENT_NATIVE_BUILDER_WAITLIST_FORM_ID?.trim();
  const envFormsOrigin =
    process.env.AGENT_NATIVE_BUILDER_WAITLIST_FORMS_ORIGIN?.trim();
  const hasExplicitTarget = Boolean(envFormId || envFormsOrigin);
  if (!hasExplicitTarget && !isAgentNativeHostedRequest(event)) {
    return null;
  }

  const formId = envFormId || DEFAULT_BUILDER_WAITLIST_FORM_ID;
  const formsOrigin = normalizeHttpOrigin(
    envFormsOrigin || DEFAULT_BUILDER_WAITLIST_FORMS_ORIGIN,
  );
  if (!formsOrigin) {
    throw new Error("Invalid Builder waitlist Forms origin");
  }

  return { formId, formsOrigin };
}

export function buildBuilderWaitlistFormPayload(
  event: H3Event,
  sessionEmail: string,
  body: BuilderWaitlistBody,
) {
  // The page URL comes from the browser, or from the Referer when it sent none;
  // its query and hash can hold a token the form has no use for.
  const appUrl =
    scrubUrl(
      cleanBuilderWaitlistText(body.pageUrl ?? body.appUrl, 2000) ??
        cleanBuilderWaitlistText(getHeader(event, "referer"), 2000) ??
        getOrigin(event),
    ) ?? "";
  const source =
    cleanBuilderWaitlistText(body.source, 100) ?? BUILDER_WAITLIST_FORM_SOURCE;
  const template = normalizeBuilderWaitlistTemplate(body.template);
  const useCase = normalizeBuilderWaitlistUseCase(body.useCase);

  return {
    data: {
      email: sessionEmail,
      orgName: cleanBuilderWaitlistText(body.orgName, 500),
      appUrl,
      prompt: cleanBuilderWaitlistText(body.prompt),
      source,
      template,
      useCase,
    },
    _hp: "",
    _meta: {
      submitterEmail: sessionEmail,
      pageUrl: appUrl,
      source,
      template,
      useCase,
    },
  };
}

async function submitBuilderWaitlistForm(
  event: H3Event,
  sessionEmail: string,
  body: BuilderWaitlistBody,
): Promise<{ submitted: boolean; formId?: string }> {
  const target = resolveBuilderWaitlistFormTargetForRequest(event);
  if (!target) return { submitted: false };

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    BUILDER_WAITLIST_FORM_TIMEOUT_MS,
  );

  try {
    const res = await fetch(
      `${target.formsOrigin}/api/submit/${encodeURIComponent(target.formId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildBuilderWaitlistFormPayload(event, sessionEmail, body),
        ),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      throw new Error(`Forms waitlist submission failed (${res.status})`);
    }
    return { submitted: true, formId: target.formId };
  } finally {
    clearTimeout(timeout);
  }
}

function parseBuilderCallbackBoolean(
  value: string | null | undefined,
): boolean | null {
  if (value == null || value === "") return null;
  return /^(1|true)$/i.test(value);
}

// Raster-only data-URI allowlist for avatar writes. SVG is deliberately absent:
// data:image/svg+xml payloads can carry inline <script> and event-handler
// attributes that execute when the browser renders them as an <img> src or
// inlines them in the DOM. Mirrors SAFE_DATA_IMAGE in sanitize-html.ts.
export const AVATAR_RASTER_MIME = /^data:image\/(png|jpe?g|gif|webp);/i;
// The client crops the photo to a 64x64 JPEG before uploading, which lands far
// under this. The cap is here because the write is a straight data URI from the
// browser: without it one request could put any size of base64 in the settings
// row that every page reads.
export const AVATAR_MAX_DATA_URL_LENGTH = 256 * 1024;

export function resolveAvatarEmailParam(
  pathname: string,
  appBasePath = "",
): string {
  const base = appBasePath.replace(/\/+$/, "");
  const avatarPaths = Array.from(
    new Set([`${base}/_agent-native/avatar/`, "/_agent-native/avatar/"]),
  );

  for (const avatarPath of avatarPaths) {
    const avatarIndex = pathname.indexOf(avatarPath);
    if (avatarIndex >= 0) {
      return pathname
        .slice(avatarIndex + avatarPath.length)
        .replace(/^\/+/, "")
        .split("/")[0];
    }
  }

  const firstSegment = pathname.replace(/^\/+/, "").split("/")[0] ?? "";
  if (!firstSegment || firstSegment === "_agent-native") return "";
  if (base && firstSegment === base.replace(/^\/+/, "")) return "";
  return firstSegment;
}

async function detectUsageEngineName(
  event: H3Event,
  userEmail: string | undefined,
): Promise<string | null> {
  try {
    const identity = userEmail
      ? await resolveAgentEngineStatusIdentity(event)
      : { userEmail, orgId: undefined };
    const status = await runWithRequestContext(identity, () =>
      resolveAgentEngineStatus({
        ...requestAgentEngineStatusDeps(),
        // Tracking only needs the engine name; skip the base-URL secret read.
        readOpenAiBaseUrlConfigured: () => false,
      }),
    );
    return status.engine ?? null;
  } catch {
    return null;
  }
}

async function trackBuilderLifecycle(
  event: H3Event,
  name: string,
  userEmail: string | undefined | null,
  properties: Record<string, unknown> = {},
): Promise<void> {
  if (!userEmail) return;
  const engine = await detectUsageEngineName(event, userEmail);
  const cookieSessionId = readAnalyticsSessionId(getHeader(event, "cookie"));
  const headerSessionId = readBrowserSessionIdHeader(event);
  const sessionId =
    cookieSessionId && headerSessionId
      ? cookieSessionId === headerSessionId
        ? cookieSessionId
        : undefined
      : (cookieSessionId ?? headerSessionId);
  track(
    name,
    {
      feature: "builder",
      ...llmConnectionTrackingProperties({
        configured: Boolean(engine),
        engine,
      }),
      ...properties,
    },
    {
      userId: userEmail,
      ...(sessionId ? { sessionId } : {}),
    },
  );
}

/**
 * Scope of the connection a role-decided disconnect removed: the stored OAuth
 * grant's scope, else the legacy keys' scope. Only org-scoped legacy keys are
 * deleted with options.
 */
export function builderDisconnectAuditScope(
  oauthScope: "user" | "org" | null,
  legacyDeleteOptions: object | undefined,
): "user" | "org" {
  return oauthScope ?? (legacyDeleteOptions ? "org" : "user");
}

export function recordBuilderConnectionAudit(input: {
  connected: boolean;
  ownerEmail: string;
  orgId: string | null | undefined;
  scope: "user" | "org";
  attribution: AuditAttribution;
}): Promise<void> {
  const org = input.scope === "org";
  return recordOrgAdminAuditEvent({
    action: input.connected ? "builder-connect" : "builder-disconnect",
    targetType: "builder-connection",
    targetId: org ? input.orgId : input.ownerEmail,
    summary: input.connected
      ? org
        ? "Connected Builder.io for the organization"
        : "Connected a personal Builder.io account"
      : org
        ? "Disconnected the organization's Builder.io"
        : "Disconnected a personal Builder.io account",
    userEmail: input.ownerEmail,
    orgId: input.orgId,
    personal: !org,
    args: { scope: input.scope },
    attribution: input.attribution,
  });
}

export function isBuilderConnectCallbackOwner(
  pendingOwner: string,
  sessionOwner: string | undefined,
): boolean {
  return Boolean(sessionOwner && sessionOwner === pendingOwner);
}

export async function consumeBuilderConnectPendingState(
  state: string,
  dependencies: {
    mutate: typeof mutateSetting;
    remove: typeof deleteSetting;
  } = { mutate: mutateSetting, remove: deleteSetting },
): Promise<Record<string, unknown> | null> {
  if (!isSignedBuilderConnectState(state)) return null;
  const pendingKey = `builder-connect-pending:${state}`;
  try {
    const pending = await dependencies.mutate(pendingKey, (current) => {
      if (!current || current.consumed === true) {
        throw new Error("Builder connect flow is missing or consumed.");
      }
      return { ...current, consumed: true, consumedAt: Date.now() };
    });
    await dependencies.remove(pendingKey).catch(() => false); // coercion-ok: row already marked consumed; delete is cleanup
    return pending;
  } catch {
    // coercion-ok: missing, consumed, or unreadable pending rows all deny the
    // callback the same way so attackers cannot probe storage errors.
    return null;
  }
}

export async function readBuilderConnectPendingState(
  state: string,
  read: typeof getSetting = getSetting,
): Promise<Record<string, unknown> | null> {
  if (!isSignedBuilderConnectState(state)) return null;
  try {
    const pending = await read(`builder-connect-pending:${state}`);
    if (!pending || pending.consumed === true) return null;
    return pending;
  } catch {
    // coercion-ok: missing, consumed, or unreadable pending rows all deny the
    // callback the same way so attackers cannot probe storage errors.
    return null;
  }
}

/**
 * Narrows cookie-recovered states to the flows that could still complete.
 * Returns null when the pending store cannot be read: unreadable is not the
 * same as dead, and treating it as dead would discard live flows.
 */
export async function selectLiveBuilderConnectStates(
  states: string[],
  now = Date.now(),
  read: typeof getSetting = getSetting,
): Promise<string[] | null> {
  const live: string[] = [];
  for (const state of states) {
    let pending: Record<string, unknown> | null;
    try {
      pending = await read(`builder-connect-pending:${state}`);
    } catch (err) {
      console.error(
        "[builder] Could not read pending-connect state:",
        (err as Error)?.message ?? err,
      );
      return null;
    }
    if (!pending || pending.consumed === true) continue;
    const expiresAt = pending.expiresAt;
    if (typeof expiresAt !== "number" || now >= expiresAt) continue;
    live.push(state);
  }
  return live;
}

const BUILDER_CONNECT_PENDING_PREFIX = "builder-connect-pending:";

export async function purgeExpiredBuilderConnectPendingStates(
  now = Date.now(),
  dependencies: {
    list: typeof listSettingsByPrefix;
    remove: typeof deleteSetting;
  } = { list: listSettingsByPrefix, remove: deleteSetting },
): Promise<number> {
  const rows = await dependencies.list(BUILDER_CONNECT_PENDING_PREFIX);
  let deleted = 0;
  for (const row of rows) {
    const expiresAt = row.value.expiresAt;
    if (typeof expiresAt === "number" && expiresAt > now) continue;
    const removed = await dependencies.remove(row.key).catch(() => false); // coercion-ok: expired pending cleanup is best-effort; a failed delete is retried on the next connect
    if (removed) deleted += 1;
  }
  return deleted;
}

type BuilderAnonymousOwnerResolver = (
  event: H3Event,
) => string | null | Promise<string | null>;

export type BuilderOwnerContext = {
  email: string | undefined;
  session: AuthSession | null;
  anonymous: boolean;
};

export async function resolveBuilderOwnerContextForRequest(
  event: H3Event,
  options: {
    anonymousOwner?: BuilderAnonymousOwnerResolver;
    getSessionForEvent?: (event: H3Event) => Promise<AuthSession | null>;
  } = {},
  mode?: "connect" | "callback",
): Promise<BuilderOwnerContext> {
  const searchParams = getFrameworkRouteRequestUrl(event).searchParams;
  // OAuth callback is session-bound; only the connect trampoline still uses a
  // signed connect token for anonymous docs/app popup ownership.
  const signedOwner =
    mode === "connect"
      ? verifyBuilderConnectTokenAndGetOwner(
          searchParams.get(BUILDER_CONNECT_PARAM),
        )
      : null;
  const session = await (options.getSessionForEvent ?? getSession)(event).catch(
    () => null,
  );
  if (session?.email) {
    if (
      signedOwner &&
      (signedOwner === session.email ||
        (isAnonymousWaitlistSessionEmail(signedOwner) &&
          isAnonymousWaitlistSessionEmail(session.email)))
    ) {
      // Public docs/app surfaces can mint a new anonymous session inside the
      // popup when cookies do not round-trip. Keep the signed flow owner in
      // that anonymous-only case, but do not override a real user session.
      return {
        email: signedOwner,
        session: signedOwner === session.email ? session : null,
        anonymous: isAnonymousWaitlistSessionEmail(signedOwner),
      };
    }
    return { email: session.email, session, anonymous: false };
  }

  if (signedOwner) {
    return {
      email: signedOwner,
      session: null,
      anonymous: isAnonymousWaitlistSessionEmail(signedOwner),
    };
  }

  const anonymousOwner = await options.anonymousOwner?.(event);
  if (anonymousOwner) {
    return { email: anonymousOwner, session: null, anonymous: true };
  }

  return { email: undefined, session: null, anonymous: false };
}

/**
 * Resolves the page-level legacy `/tools` → `/extensions` redirect target.
 *
 * Returns the absolute path (with optional query string) to redirect to,
 * or `null` if the request should fall through to the SPA / next handler.
 *
 * Skips:
 *   - Framework API namespace (`/_agent-native/tools/*` is handled separately
 *     as a legacy alias and intentionally stays mounted as `tools`).
 *   - Anything that isn't `/tools` or a `/tools/...` page navigation, after
 *     the configured app base path is stripped off.
 *
 * Exported for tests; the runtime middleware below is a thin wrapper.
 */
export function resolveLegacyToolsRedirect(
  rawPath: string,
  search: string,
): string | null {
  if (rawPath === "/_agent-native" || rawPath.startsWith("/_agent-native/")) {
    return null;
  }
  const pathname = stripAppBasePath(rawPath);
  if (pathname !== "/tools" && !pathname.startsWith("/tools/")) return null;
  const suffix = pathname === "/tools" ? "" : pathname.slice("/tools".length);
  const basePath = getConfiguredAppBasePath();
  return `${basePath}/extensions${suffix}${search}`;
}

export function getFrameworkRouteRequestUrl(event: H3Event): URL {
  const url = getRequestURL(event);
  if (url.search) return url;

  // In some mounted Nitro/H3 paths, `event.url` is normalized while the raw
  // Node request URL still has the query string. Builder callbacks carry the
  // signed `_an_state` there, so preserve it before validating the flow.
  const rawUrl =
    event.node?.req?.url ??
    (typeof event.path === "string" ? event.path : undefined);
  const queryStart = rawUrl?.indexOf("?") ?? -1;
  if (queryStart < 0) return url;
  url.search = rawUrl!.slice(queryStart);
  return url;
}

export interface BuilderRelayPendingRecord {
  ownerEmail: string;
  orgId: string | null;
  role: string | null;
  targetOrigin: string;
  basePath: string;
  expiresAt: number;
  tracking?: BuilderConnectTrackingParams;
}

export interface ConsumeBuilderRelayDependencies {
  getPending: (key: string) => Promise<Record<string, unknown> | null>;
  deletePending: (key: string) => Promise<boolean>;
  writeCredentials: (
    ownerEmail: string,
    credentials: BuilderRelayCredentials,
    scope: { orgId: string | null; role: string | null },
  ) => Promise<unknown>;
}

function builderRelayPendingKey(flowId: string): string {
  return `builder-pending-relay:${flowId}`;
}

function parseBuilderRelayPendingRecord(
  value: Record<string, unknown> | null,
): BuilderRelayPendingRecord | null {
  if (
    !value ||
    typeof value.ownerEmail !== "string" ||
    typeof value.targetOrigin !== "string" ||
    typeof value.basePath !== "string" ||
    typeof value.expiresAt !== "number"
  ) {
    return null;
  }
  return {
    ownerEmail: value.ownerEmail,
    orgId: typeof value.orgId === "string" ? value.orgId : null,
    role: typeof value.role === "string" ? value.role : null,
    targetOrigin: value.targetOrigin,
    basePath: value.basePath,
    expiresAt: value.expiresAt,
    tracking:
      value.tracking && typeof value.tracking === "object"
        ? (value.tracking as BuilderConnectTrackingParams)
        : undefined,
  };
}

/**
 * Authenticated one-shot receiver for the second hop of Builder preview auth.
 * Owner and org scope always come from the preview's pending record; the
 * corporate callback cannot choose them in its POST body.
 */
export async function consumeBuilderRelayRequest(
  input: {
    rawBody: string;
    timestamp: string | null | undefined;
    flowId: string | null | undefined;
    signature: string | null | undefined;
    requestOrigin: string;
    requestBasePath: string;
    now?: number;
  },
  dependencies: ConsumeBuilderRelayDependencies,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (input.rawBody.length > 64 * 1024) {
    return {
      ok: false,
      status: 413,
      error: "Builder relay request is too large",
    };
  }
  let verified: ReturnType<typeof verifyBuilderRelayRequest>;
  try {
    verified = verifyBuilderRelayRequest({
      body: input.rawBody,
      timestamp: input.timestamp,
      flowId: input.flowId,
      signature: input.signature,
      requestOrigin: input.requestOrigin,
      requestBasePath: input.requestBasePath,
      now: input.now,
    });
  } catch {
    return { ok: false, status: 503, error: "Builder relay is not configured" };
  }
  if (!verified) {
    return { ok: false, status: 401, error: "Invalid Builder relay request" };
  }
  const pendingKey = builderRelayPendingKey(verified.payload.flowId);
  const pending = parseBuilderRelayPendingRecord(
    await dependencies.getPending(pendingKey).catch(() => null),
  );
  const now = input.now ?? Date.now();
  if (
    !pending ||
    pending.expiresAt < now ||
    pending.ownerEmail !== verified.payload.ownerEmail ||
    pending.targetOrigin !== verified.payload.targetOrigin ||
    pending.basePath !== verified.payload.basePath
  ) {
    return { ok: false, status: 403, error: "No active Builder relay flow" };
  }

  // A successful delete, not merely a resolved promise, is the one-shot gate.
  // It happens before credential persistence so replay is impossible even if
  // the downstream write fails and the human has to start a fresh flow.
  const consumed = await dependencies
    .deletePending(pendingKey)
    .catch(() => false);
  if (consumed !== true) {
    return {
      ok: false,
      status: 409,
      error: "Builder relay flow was already consumed",
    };
  }

  await dependencies.writeCredentials(
    pending.ownerEmail,
    verified.body.credentials,
    { orgId: pending.orgId, role: pending.role },
  );
  return { ok: true };
}

export async function readBuilderRelayRequestBody(
  event: H3Event,
): Promise<string> {
  await assertBodySize(event, 64 * 1024);
  return (await readRawBody(event, "utf8")) ?? "";
}

function redactValues(text: string, values: Array<string | null | undefined>) {
  let out = text;
  for (const value of values) {
    if (value) out = out.split(value).join("[redacted]");
  }
  return out;
}

type NitroPluginDef = (nitroApp: any) => void | Promise<void>;

export interface CoreRoutesPluginOptions {
  /**
   * Allow authenticated extension creation through
   * POST /_agent-native/extensions (and the legacy /tools alias).
   * Existing extension runtime, read, edit, and deep-link routes stay mounted
   * when this is false. Default: false.
   *
   * @deprecated Extensions are deprecated. New apps should leave this off and
   * customize the app with mods. Existing extensions keep working.
   */
  extensionTools?: boolean;
  /** Route path for the SSE endpoint. Default: "/_agent-native/events" */
  sseRoute?: string;
  /** Disable the SSE endpoint entirely. */
  disableSSE?: boolean;
  /**
   * Close an SSE stream after this many milliseconds instead of holding it
   * open indefinitely, so the stream ends at 200 and the client reconnects
   * instead of the platform killing the invocation and recording a runtime
   * timeout. Only applies on a long-lived host, or a production serverless
   * request from a bundle old enough to still stream (see the SSE mount) —
   * a request that opts into the 204 short-circuit never reaches the stream,
   * so this value is unused for it. Default: unset (no cap).
   * `createCoreRoutesPlugin` throws on a zero, negative, or non-finite value.
   */
  sseMaxDurationMs?: number;
  /** Disable the /_agent-native/ping health check. */
  disablePing?: boolean;
  /** Disable the /_agent-native/health DB liveness + warmup probe. */
  disableHealth?: boolean;
  /**
   * Callback paths emitted by this app's Google OAuth health contract. The
   * default is the shared framework callback; app-owned callbacks must opt in
   * so fleet probes read the deployed app instead of guessing from a hostname.
   */
  googleOAuthCallbackPaths?: string[];
  /** Whether the managed Google client is deployment- or user-scoped. */
  googleOAuthCredentialMode?: "managed" | "user";
  /**
   * Whether this app exposes deployment-level Google workspace OAuth. Custom
   * core-route plugins must declare this; the framework default declares that
   * managed OAuth is not applicable.
   */
  googleOAuthManagedConnection?: "required" | "not_applicable";
  /** Disable the /_agent-native/application-state routes. */
  disableAppState?: boolean;
  /**
   * Let anonymous visitors keep application state under the owner that
   * `anonymousOwner` resolves, instead of answering them 401. For apps whose
   * chat or pages run for visitors without a session (a guest chat): the
   * client's navigation, URL and composer preference sync then works for them
   * too. Off by default, since every anonymous visitor then gets state rows.
   */
  anonymousApplicationState?: boolean;
  /** Check normalized application-state keys before returning single or batch reads. */
  applicationStateReadFilter?: AppStateReadFilter;
  /** Disable the /_agent-native/open deep-link route. */
  disableOpenRoute?: boolean;
  /** Disable the /_agent-native/embed/start iframe session launcher. */
  disableEmbedRoute?: boolean;
  /**
   * Everything about this app's MCP connect surface — whether the Connect page
   * and OAuth endpoints are mounted, and the server id clients key it by.
   * See `CoreRoutesMcpOptions`.
   *
   * Replaces the top-level `disableMcpConnect`, `mcpConnectServerName`,
   * `mcpConnectAppId`, and `mcpConnectAppName`, which stay accepted for one
   * minor. Setting both forms to disagreeing values throws at plugin init
   * rather than silently picking one.
   */
  mcp?: CoreRoutesMcpOptions;

  /** @deprecated Use `mcp.connect: false`. */
  disableMcpConnect?: boolean;
  /** @deprecated Use `mcp.serverName`. */
  mcpConnectServerName?: string;
  /** @deprecated Set `app.id` in `defineAppConfig()`. */
  mcpConnectAppId?: string;
  /** @deprecated Set `app.name` in `defineAppConfig()`. */
  mcpConnectAppName?: string;
  /** Per-template override mapping deep-link params → client SPA path.
   *  See `createOpenRouteHandler`. */
  resolveOpenPath?: import("./open-route.js").OpenRouteOptions["resolveOpenPath"];
  /** Per-template allowlist for open-route targets that may redirect without
   *  a browser session. See `createOpenRouteHandler`. */
  allowUnauthenticatedOpen?: import("./open-route.js").OpenRouteOptions["allowUnauthenticatedOpen"];
  /** Env key configuration. Enables env-status and env-vars routes. */
  envKeys?: EnvKeyConfig[];
  /**
   * Optional owner resolver for narrowly-scoped public routes. Used by public
   * pages that let anonymous viewers connect Builder credentials for their
   * own browser-scoped agent session.
   */
  anonymousOwner?: BuilderAnonymousOwnerResolver;
}

const DEFAULT_GOOGLE_OAUTH_CALLBACK_PATH = "/_agent-native/google/callback";
const GOOGLE_OAUTH_CALLBACK_PATH_PATTERN =
  /^\/_agent-native\/[A-Za-z0-9._/-]+\/callback$/;

function normalizeGoogleOAuthCallbackPaths(paths?: string[]): string[] {
  const values = [...new Set(paths ?? [DEFAULT_GOOGLE_OAUTH_CALLBACK_PATH])];
  if (
    values.length === 0 ||
    values.some((value) => !GOOGLE_OAUTH_CALLBACK_PATH_PATTERN.test(value))
  ) {
    throw new Error(
      "googleOAuthCallbackPaths must contain /_agent-native/*/callback paths.",
    );
  }
  return values;
}

interface LegacyCoreRouteInitSettings {
  persistedEnvVars: Record<string, string> | null;
  builderDisconnected: { at?: number } | null;
}

type CoreRouteSettingReader = (
  key: string,
) => Promise<Record<string, unknown> | null>;

export async function readLegacyCoreRouteInitSettings(
  readSetting: CoreRouteSettingReader = getSetting,
): Promise<LegacyCoreRouteInitSettings> {
  const readOrNull = async (key: string) => {
    try {
      return await readSetting(key);
    } catch {
      return null;
    }
  };
  const [persistedEnvVars, builderDisconnected] = await Promise.all([
    readOrNull("persisted-env-vars"),
    readOrNull("builder-disconnected"),
  ]);
  return {
    persistedEnvVars: persistedEnvVars as Record<string, string> | null,
    builderDisconnected: builderDisconnected as { at?: number } | null,
  };
}

/**
 * Production release jobs own schema setup. Request functions must not spend
 * their cold-start budget on legacy cleanup or best-effort table warmups.
 */
export function shouldRunCoreRouteBootDatabaseWork(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return !isProductionServerlessFunctionRuntime(env);
}

/** Public discovery is a picker, not a credential registry. */
export function stripRemoteAgentAuth<
  T extends { auth?: unknown; kind?: unknown },
>(agent: T): Omit<T, "auth" | "kind"> {
  const { auth: _auth, kind: _kind, ...publicAgent } = agent;
  return publicAgent;
}

/** Credentialed probes may only replay a saved, access-scoped connection. */
export function matchesSavedHostedAgentProbe(
  agent: {
    url: string;
    cardUrl?: string;
    auth?: RemoteAgentAuth;
    kind?: RemoteAgentKind;
  },
  requested: {
    url: string;
    cardUrl?: string;
    auth?: RemoteAgentAuth;
    kind?: RemoteAgentKind;
  },
): boolean {
  const normalize = (value: string) =>
    parseRemoteAgentUrl(value, { allowLoopbackHttp: true }) ?? value.trim();
  if (
    normalize(agent.url) !== normalize(requested.url) ||
    (agent.cardUrl ? normalize(agent.cardUrl) : undefined) !==
      (requested.cardUrl ? normalize(requested.cardUrl) : undefined)
  ) {
    return false;
  }
  if (requested.kind) {
    const kind = agent.kind;
    return Boolean(
      kind?.provider === requested.kind.provider &&
      kind.agentId === requested.kind.agentId &&
      kind.environmentId === requested.kind.environmentId &&
      kind.credentialRef === requested.kind.credentialRef,
    );
  }
  const agentAuth = agent.auth;
  const requestedAuth = requested.auth;
  if (!agentAuth || !requestedAuth) return false;
  if (agentAuth.type === "bearer") {
    return (
      requestedAuth.type === "bearer" &&
      agentAuth.credentialRef === requestedAuth.credentialRef
    );
  }
  return (
    requestedAuth.type === "oauth-client-credentials" &&
    agentAuth.tokenUrl === requestedAuth.tokenUrl &&
    agentAuth.clientId === requestedAuth.clientId &&
    agentAuth.clientSecretRef === requestedAuth.clientSecretRef &&
    agentAuth.scope === requestedAuth.scope
  );
}

function isAnthropicManagedAgentsApiUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname === "api.anthropic.com";
}

type PublicAgentDiscovery = (
  selfAppId?: string,
) => Promise<import("./agent-discovery.js").DiscoveredAgent[]>;

export function createPublicRemoteAgentsHandler(
  discover: PublicAgentDiscovery = async (selfAppId) => {
    const { discoverAgents } = await import("./agent-discovery.js");
    return discoverAgents(selfAppId);
  },
) {
  return defineEventHandler(async (event) => {
    if (getMethod(event) !== "GET") {
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }
    const selfAppId =
      getRequestURL(event).searchParams.get("selfAppId") ?? undefined;
    const agents = await discover(selfAppId);
    return { agents: agents.map(stripRemoteAgentAuth) };
  });
}

export function getBuilderConnectErrorDisposition(
  error: unknown,
  connectAttemptId: string | null,
): "correlated" | "legacy" | null {
  if (!error || typeof error !== "object" || !("message" in error)) {
    return null;
  }
  const attemptId = "attemptId" in error ? error.attemptId : undefined;
  if (typeof attemptId === "string") {
    return attemptId === connectAttemptId ? "correlated" : null;
  }
  return "legacy";
}

export function getBuilderConnectErrorKey(
  ownerEmail: string,
  connectAttemptId: string | null = null,
): string {
  return connectAttemptId
    ? `builder-connect-error:${ownerEmail}:${connectAttemptId}`
    : `builder-connect-error:${ownerEmail}`;
}

function getAnStudioLinkedKey(ownerEmail: string, connectAttemptId: string) {
  return `an-studio-linked:${ownerEmail}:${connectAttemptId}`;
}

function getBuilderConnectErrorCleanupKeys(
  ownerEmail: string,
  connectAttemptId: string | null,
): string[] {
  const legacyKey = getBuilderConnectErrorKey(ownerEmail);
  const attemptKey = getBuilderConnectErrorKey(ownerEmail, connectAttemptId);
  return attemptKey === legacyKey ? [legacyKey] : [attemptKey, legacyKey];
}

// Decide whether a Builder connect or activation request originated from this
// app's own UI (allowed) or from a foreign origin (cross-site CSRF attempt —
// rejected). Sec-Fetch-Site is the modern signal:
//   - "same-origin": user clicked Connect from our own pages — allow
//   - "none": typed in URL bar / bookmark / browser extension — allow
//   - "same-site" / "cross-site" / missing-but-with-foreign-Origin
//     all map to reject.
// For older browsers without Sec-Fetch-* we fall back to Origin and
// then Referer, comparing against the request's resolved origin.
function isSameOriginConnect(event: H3Event): boolean {
  const fetchSite = getHeader(event, "sec-fetch-site");
  if (fetchSite === "same-origin" || fetchSite === "none") return true;
  if (fetchSite) return false; // browser told us it's cross-site/same-site
  const expected = getBuilderBrowserOriginForEvent(event).replace(/\/+$/, "");
  const origin = getHeader(event, "origin");
  if (origin) return origin.replace(/\/+$/, "") === expected;
  const referer = getHeader(event, "referer");
  if (referer) {
    try {
      return new URL(referer).origin === expected;
    } catch {
      // coercion-ok: an unparsable Referer is treated as cross-origin, which rejects
      return false;
    }
  }
  // No Sec-Fetch-Site, no Origin, no Referer — pre-2020 browser
  // making a top-level navigation. Allow; cookies are still
  // session-bound so the worst case degrades to the prior behavior.
  return true;
}

type BuilderConnectMember = {
  orgId: string | null;
  role: string | null;
  deny: string | null;
};

/**
 * Authorizes the Builder.io connection a connect or account activation names,
 * before anything is written. Returns the refusal, or the membership a named
 * connection resolved (null when the request named none).
 */
async function authorizeBuilderConnectScope(
  event: H3Event,
  ownerEmail: string,
  scope: BuilderConnectionScope | null,
): Promise<
  | { deny: { message: string; reason: string } }
  | { member: BuilderConnectMember | null }
> {
  if (scope) {
    const member = await resolveBuilderConnectAuthorization(
      event,
      ownerEmail,
      scope,
    );
    return member.deny
      ? { deny: { message: member.deny, reason: "org_authorization_required" } }
      : { member };
  }
  const restriction = await resolveScopelessBuilderConnectRestriction(
    event,
    ownerEmail,
  );
  return restriction
    ? {
        deny: {
          message: restriction,
          reason: PERSONAL_PROVIDER_KEYS_RESTRICTED_ERROR_CODE,
        },
      }
    : { member: null };
}

export type BuilderAccountActivationResult =
  | { ok: true; scope: "user" | "org"; code?: string }
  | {
      ok: false;
      status: number;
      message: string;
      /** Why it failed, for tracking. */
      reason: string;
      /** What the client acts on, when it differs from a plain failure. */
      code?: string;
    };

interface BuilderAccountActivationInput {
  newAccountOnly?: boolean;
  signupActivationReceipt?: string;
  ownerEmail: string;
  session: AuthSession | null;
  provisioningToken: string | null | undefined;
  requestedScope: BuilderConnectionScope | null;
  /** The membership `authorizeBuilderConnectScope` resolved. */
  member: BuilderConnectMember | null;
  connectAttemptId: string | null;
  tracking: BuilderConnectTrackingParams;
}

/** Read the exact automatic-write receipt using the same membership policy as activation. */
export async function reconcileBuilderSignupActivation(
  event: H3Event,
  session: AuthSession,
  owner: { experimentId: string; attempt: string; startedAt: number },
): Promise<boolean> {
  // Activation permits solo users at personal scope, so a deny here is not a
  // refusal. Do not refuse an existing org connection either: that completed
  // write is precisely what we are recovering.
  const member = await resolveBuilderOrgMutation(event, {
    allowMemberInitiation: true,
  });
  return hasCompletedAutomaticBuilderSignup(
    session.email,
    `${owner.experimentId}:${owner.attempt}`,
    owner.startedAt,
    member,
  );
}

/**
 * One-click Builder.io account activation: create the account with one
 * signed server-to-server call and store its keys for the signed-in owner.
 * `POST /builder/provision` and the popup-era `GET /builder/connect` provision
 * mode both run exactly this, after `authorizeBuilderConnectScope`.
 */
export async function activateBuilderAccount(
  event: H3Event,
  input: BuilderAccountActivationInput,
): Promise<BuilderAccountActivationResult> {
  const { ownerEmail, session, connectAttemptId } = input;
  const fail = async (
    status: number,
    message: string,
    reason: string,
    code?: string,
    diagnostics: Record<string, unknown> = {},
  ): Promise<BuilderAccountActivationResult> => {
    await trackBuilderLifecycle(event, "builder connect failed", ownerEmail, {
      ...builderConnectTrackingProperties(input.tracking),
      reason,
      stage: "provision",
      ...diagnostics,
    });
    return { ok: false, status, message, reason, ...(code ? { code } : {}) };
  };

  if (!isBuilderAccountProvisioningEnabled()) {
    return fail(
      503,
      "Builder account activation is not available.",
      "provision_not_configured",
    );
  }
  if (
    !session?.token ||
    !verifyBuilderProvisioningToken(
      input.provisioningToken,
      ownerEmail,
      session.token,
    )
  ) {
    return fail(
      403,
      "This activation link is expired. Refresh Builder.io setup and try again.",
      "provision_token_invalid",
    );
  }
  if (session.emailVerified !== true) {
    return fail(
      403,
      "Verify your email before using Builder.io.",
      "email_not_verified",
    );
  }

  try {
    const activation = await decideBuilderActivation(event, {
      ownerEmail,
      requestedScope: input.requestedScope,
      ...(input.member ? { member: input.member } : {}),
    });
    if ("refuse" in activation) {
      const { status, message, reason, code } = activation.refuse;
      return fail(status, message, reason, code);
    }
    const activationOrg = activation.write;
    const credentials = await provisionBuilderAccount({
      ...(input.newAccountOnly ? { newAccountOnly: true } : {}),
      email: ownerEmail,
      name: session.name,
      agentNativeApp: input.tracking.agentNativeApp,
      agentNativeTemplate: input.tracking.agentNativeTemplate,
    });
    const { writeBuilderCredentials } =
      await import("./credential-provider.js");
    let written: Awaited<ReturnType<typeof writeBuilderCredentials>>;
    try {
      const writeOptions = input.signupActivationReceipt
        ? {
            ...activationOrg,
            automaticSignupReceipt: input.signupActivationReceipt,
          }
        : (activationOrg ?? undefined);
      written = await writeBuilderCredentials(
        ownerEmail,
        credentials,
        writeOptions,
      );
    } catch (error) {
      captureError(error, { route: "builder.provision.credential-write" });
      return fail(
        409,
        "A Builder.io account already exists for this email. Sign in to Builder.io to use it.",
        "credential_write_failed",
        "account_exists",
      );
    }
    try {
      await Promise.all([
        deleteSetting("builder-disconnected").catch(
          () => false, // coercion-ok: best-effort cleanup after successful provisioning
        ),
        ...getBuilderConnectErrorCleanupKeys(ownerEmail, connectAttemptId).map(
          (key) =>
            deleteSetting(key).catch(
              () => false, // coercion-ok: best-effort cleanup after successful provisioning
            ),
        ),
      ]);
      await trackBuilderLifecycle(
        event,
        "builder connect succeeded",
        ownerEmail,
        {
          ...builderConnectTrackingProperties(input.tracking),
          stage: "provision",
          credential_scope: written.scope,
          account_provisioned: true,
        },
      );
      track(
        "llm_credential_changed",
        {
          change_type: "connected",
          provider: "builder",
          scope: written.scope,
          credential_kind: "builder",
        },
        { userId: ownerEmail },
      );
      await recordBuilderConnectionAudit({
        connected: true,
        ownerEmail,
        orgId: activationOrg?.orgId ?? null,
        scope: written.scope,
        attribution: routeAuditAttribution(event),
      });
    } catch (error) {
      captureError(error, {
        route: "builder.provision.post-write",
        tags: { credential_write: "completed" },
      });
      return {
        ok: true,
        scope: written.scope,
        code: "post_write_reporting_failed",
      };
    }
    return { ok: true, scope: written.scope };
  } catch (error) {
    const provisioningError =
      error instanceof BuilderAccountProvisioningError ? error : null;
    console.error("[builder] Agent-Native account provisioning failed:", {
      errorType: error instanceof Error ? error.name : typeof error,
      upstreamStatus: provisioningError?.upstreamStatus ?? null,
    });
    if (isBuilderAccountAlreadyExistsError(error)) {
      return fail(
        409,
        "A Builder.io account already exists for this email. Sign in to Builder.io to use it.",
        "account_exists",
        "account_exists",
      );
    }
    const failure = classifyBuilderProvisioningFailure(provisioningError);
    return fail(
      BUILDER_UPSTREAM_FAILURE_STATUS,
      failure.message,
      failure.code,
      failure.code,
      {
        upstream_response_received: provisioningError?.upstreamStatus != null,
        upstream_status: provisioningError?.upstreamStatus ?? null,
        upstream_body: provisioningError?.upstreamErrorBody ?? null,
        upstream_body_read_error_type:
          provisioningError?.upstreamBodyReadErrorType ?? null,
        upstream_error_type: error instanceof Error ? error.name : typeof error,
      },
    );
  }
}

const builderProvisionBodySchema = z.object({
  // Checked by activateBuilderAccount, so a missing token is refused like an
  // expired one and the client's refresh-and-retry covers both.
  provisioningToken: z.string().max(4096).optional(),
  scope: z.enum(["org", "personal"]).optional(),
  /** Signed connect token from status, for hosts that mislabel the fetch's origin. */
  connectToken: z.string().min(1).max(4096).optional(),
});

/**
 * `POST /_agent-native/builder/provision` — one-click Builder.io account
 * activation as a single JSON request, no popup. Session cookies are
 * SameSite=None, so this requires a JSON body (a cross-site form cannot send
 * one without a preflight), the same-origin gate `/builder/connect` uses, and
 * the provisioning token from `/builder/status`, which is bound to the
 * caller's session and readable only by the app itself.
 */
export function createBuilderProvisionHandler(
  resolveOwnerContext: (event: H3Event) => Promise<BuilderOwnerContext>,
) {
  return defineEventHandler(async (event) => {
    setResponseHeader(event, "Cache-Control", "no-store");
    const refuse = (status: number, code: string, message: string) => {
      setResponseStatus(event, status);
      return { ok: false as const, code, message };
    };
    if (getMethod(event) !== "POST") {
      setResponseHeader(event, "Allow", "POST");
      return refuse(405, "method_not_allowed", "Method not allowed");
    }
    const contentType = getHeader(event, "content-type") ?? "";
    if (!/^application\/json\s*(;|$)/i.test(contentType)) {
      return refuse(415, "unsupported_media_type", "Send a JSON body.");
    }
    const ownerContext = await resolveOwnerContext(event);
    const ownerEmail = ownerContext.email;
    if (
      !ownerEmail ||
      !ownerContext.session ||
      ownerContext.anonymous ||
      isAnonymousWaitlistSessionEmail(ownerEmail)
    ) {
      return refuse(401, "unauthorized", "Sign in to activate Builder.io.");
    }
    let body: unknown;
    try {
      body = await readBodyWithSizeLimit(event, 16 * 1024);
    } catch {
      return refuse(400, "invalid_request", "Invalid request body.");
    }
    const parsed = builderProvisionBodySchema.safeParse(body);
    if (!parsed.success) {
      return refuse(400, "invalid_request", "Invalid request body.");
    }
    const tracking = getBuilderConnectTrackingParams(
      getFrameworkRouteRequestUrl(event).searchParams,
    );
    const connectTokenOwner = parsed.data.connectToken
      ? verifyBuilderConnectTokenAndGetOwner(parsed.data.connectToken)
      : null;
    if (!isSameOriginConnect(event) && connectTokenOwner !== ownerEmail) {
      await trackBuilderLifecycle(event, "builder connect failed", ownerEmail, {
        ...builderConnectTrackingProperties(tracking),
        reason: "cross_origin",
        stage: "provision",
        sec_fetch_site: getHeader(event, "sec-fetch-site") ?? null,
      });
      return refuse(403, "cross_origin", "Cross-origin request rejected");
    }
    const requestedScope = parsed.data.scope ?? null;
    const scopeAuthorization = await authorizeBuilderConnectScope(
      event,
      ownerEmail,
      requestedScope,
    );
    if ("deny" in scopeAuthorization) {
      await trackBuilderLifecycle(event, "builder connect failed", ownerEmail, {
        ...builderConnectTrackingProperties(tracking),
        reason: scopeAuthorization.deny.reason,
        stage: "provision",
      });
      return refuse(
        403,
        scopeAuthorization.deny.reason,
        scopeAuthorization.deny.message,
      );
    }
    const result = await activateBuilderAccount(event, {
      ownerEmail,
      session: ownerContext.session,
      provisioningToken: parsed.data.provisioningToken,
      requestedScope,
      member: scopeAuthorization.member,
      connectAttemptId: null,
      tracking,
    });
    if (!result.ok) {
      return refuse(
        result.status,
        result.code ?? result.reason,
        result.message,
      );
    }
    return { ok: true as const, scope: result.scope };
  });
}

/**
 * Creates a Nitro plugin that mounts all standard agent-native framework routes.
 *
 * All routes are mounted under `/_agent-native/` to avoid collisions
 * with template-specific routes.
 *
 * Routes:
 *   GET    /_agent-native/poll                          — polling endpoint for change detection
 *   GET    /_agent-native/events (or custom)            — SSE endpoint for real-time sync
 *   GET    /_agent-native/ping                          — health check; add ?configuration=1 for redacted deploy diagnostics
 *   GET    /_agent-native/health                        — DB liveness probe + scale-to-zero warmup
 *   GET    /_agent-native/env-status                    — env key configuration status (when envKeys provided)
 *   POST   /_agent-native/env-vars                      — compatibility route that saves keys to scoped DB secrets
 *   GET    /_agent-native/application-state?keys=a,b,c  — batched read of many keys
 *   POST   /_agent-native/application-state            — batched write of many keys
 *   GET    /_agent-native/application-state/:key        — read application state
 *   PUT    /_agent-native/application-state/:key        — write application state
 *   DELETE /_agent-native/application-state/:key        — delete application state
 *   GET    /_agent-native/application-state/compose     — list compose drafts
 *   DELETE /_agent-native/application-state/compose     — delete all compose drafts
 *   GET    /_agent-native/application-state/compose/:id — get compose draft
 *   PUT    /_agent-native/application-state/compose/:id — upsert compose draft
 *   PATCH  /_agent-native/application-state/compose/:id — save a compose draft only if it's unchanged
 *   DELETE /_agent-native/application-state/compose/:id — delete compose draft
 */
/**
 * Route every Nitro route error through the provider-agnostic `captureError()`
 * registry, filtered by the shared noise rules.
 *
 * This lives here rather than in `sentry-plugin.ts` because that plugin bails
 * out when no `SENTRY_DSN` is configured — wiring the hook there meant an app
 * running PostHog (or any other backend) with no Sentry project reported no
 * route errors at all, while still looking configured.
 */
function wireRouteErrorCapture(nitroApp: any): void {
  nitroApp.hooks?.hook?.(
    "error",
    (error: unknown, ctx?: { event?: H3Event }) => {
      try {
        const event = ctx?.event;
        const route = (() => {
          try {
            return event?.url?.pathname;
            // coercion-ok: a missing route tag must not suppress the error
          } catch {
            return undefined;
          }
        })();
        const userAgent = (() => {
          try {
            return event ? getHeader(event, "user-agent") : undefined;
            // coercion-ok: a missing UA tag must not suppress the error
          } catch {
            return undefined;
          }
        })();

        // The shared noise rules and flood control live in `captureError()`, so
        // this hook and every explicit call site go through the same boundary.
        captureError(error, {
          route,
          method: event ? getMethod(event) : undefined,
          userAgent,
          handled: false,
        });
        // coercion-ok: rethrowing here would replace the app's real error
      } catch {
        // Error reporting must never escape into Nitro's error path.
      }
    },
  );
}

export { ensureS3FileUploadProvider };

export interface OAuthCustodyBuilderKeyStatus {
  privateKeyConfigured: boolean;
  publicKeyConfigured: boolean;
  orgName: string;
  /**
   * True when the key-pair lookup itself failed (credential store
   * unreadable, org lookup error, a thrown import) rather than confirming
   * no keys exist. privateKeyConfigured/publicKeyConfigured stay `false` in
   * both cases — this is the only signal that tells "never configured"
   * apart from "couldn't check right now", so a transient store blip can't
   * read downstream as "the user never connected Builder keys".
   */
  keyLookupFailed: boolean;
  optionalMetadataLookupFailure?: "unreadable" | "unavailable";
}

export function hasUnavailableBuilderCredentialPair(credentials: {
  privateKey: string | null;
  publicKey: string | null;
  lookupFailed: boolean;
}): boolean {
  return (
    credentials.lookupFailed &&
    !(credentials.privateKey && credentials.publicKey)
  );
}

/**
 * Resolves the classic Builder key-pair status for a request that already
 * has Builder MCP OAuth custody (the connection-status handler's `configured`
 * is already `true` by the time this runs — OAuth alone proves the chat
 * gateway). Exported so the connection-status route's OAuth-custody branch is
 * unit-testable without standing up the full plugin.
 */
export async function resolveOAuthCustodyBuilderKeyStatus(
  dependencies: {
    role?: string | null;
    resolveOrgCredentialPair?: () => Promise<[string, string] | null>;
    resolveCredentialsDetailed?: () => Promise<{
      privateKey: string | null;
      publicKey: string | null;
      orgName: string | null;
      lookupFailed: boolean;
      optionalMetadataLookupFailure?: "unreadable" | "unavailable";
    }>;
  } = {},
): Promise<OAuthCustodyBuilderKeyStatus> {
  try {
    if (isBuilderOrgManagerRole(dependencies.role)) {
      const resolveOrgCredentialPair =
        dependencies.resolveOrgCredentialPair ??
        (async () => {
          const orgId = getRequestOrgId()?.trim();
          if (!orgId) return null;
          const { readAppSecrets } = await import("../secrets/storage.js");
          const { getBuilderCredentialAuthFailure } =
            await import("./credential-provider.js");
          for (const scope of ["org", "workspace"] as const) {
            const secrets = await readAppSecrets({
              keys: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
              scope,
              scopeId: orgId,
            });
            const privateKey = secrets.get("BUILDER_PRIVATE_KEY")?.value;
            const publicKey = secrets.get("BUILDER_PUBLIC_KEY")?.value;
            if (!privateKey || !publicKey) continue;
            if (
              !(await getBuilderCredentialAuthFailure({
                privateKey,
                publicKey,
              }))
            ) {
              return [privateKey, publicKey];
            }
          }
          return null;
        });
      const pair = await resolveOrgCredentialPair();
      if (pair) {
        return {
          privateKeyConfigured: true,
          publicKeyConfigured: true,
          orgName: "Builder OAuth",
          keyLookupFailed: false,
        };
      }
    }

    const resolveCredentialsDetailed =
      dependencies.resolveCredentialsDetailed ??
      (async () => {
        const { resolveBuilderCredentialsDetailed } =
          await import("./credential-provider.js");
        return resolveBuilderCredentialsDetailed();
      });
    const creds = await resolveCredentialsDetailed();
    return {
      privateKeyConfigured: !!creds.privateKey,
      publicKeyConfigured: !!creds.publicKey,
      orgName:
        typeof creds.orgName === "string" && creds.orgName
          ? creds.orgName
          : "Builder OAuth",
      keyLookupFailed: creds.lookupFailed,
      ...(creds.optionalMetadataLookupFailure
        ? {
            optionalMetadataLookupFailure: creds.optionalMetadataLookupFailure,
          }
        : {}),
    };
  } catch {
    // OAuth already proves the chat gateway, so a thrown key-pair lookup
    // here must not abort the response — but it is unreadable, not
    // confirmed-absent, so keyLookupFailed has to say so (see the field doc
    // above) instead of silently landing on the same `false`s as a real miss.
    return {
      privateKeyConfigured: false,
      publicKeyConfigured: false,
      orgName: "Builder OAuth",
      keyLookupFailed: true,
    };
  }
}

const OAUTH_POPUP_WAITING_HTML =
  '<!doctype html><html><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><title></title></head><body></body></html>';
const OAUTH_POPUP_RESUME_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function oauthPopupCompletionHtml(
  locale: string,
  connectionDoneMessage: string,
  completionId?: string,
): string {
  const persistCompletion = completionId
    ? `try{localStorage.setItem("agent-native:mcp-connection-completion:${completionId}","1")}catch(error){console.error("Could not persist OAuth completion",error)}`
    : "";
  const completionMessage = completionId
    ? `{type:"agent-native:workspace-connection-complete",completionId:"${completionId}"}`
    : '{type:"agent-native:workspace-connection-complete"}';
  // A UI served from another origin (runtime.apiBaseUrl) may have opened this
  // popup. postMessage to an origin other than the opener's is dropped, so
  // naming every listed UI origin reaches only the real opener.
  const uiOrigins = [
    ...new Set(readCorsAllowedOrigins().map(normalizeCorsOrigin)),
  ];
  const notifyUiOrigins = uiOrigins.length
    ? `for (const origin of ${JSON.stringify(uiOrigins).replace(/</g, "\\u003c")}) window.opener?.postMessage(${completionMessage}, origin);`
    : "";
  const direction = locale === "ar-SA" ? "rtl" : "ltr";
  return `<!doctype html>
<html lang="${locale}" dir="${direction}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <title>${connectionDoneMessage}</title>
    <style>
      :root { color-scheme: light dark; font-family: system-ui, sans-serif; }
      body { min-height: 100vh; margin: 0; display: grid; place-items: center; background: Canvas; color: CanvasText; }
      main { display: grid; justify-items: center; gap: 16px; padding: 24px; text-align: center; }
      /* guard:allow-raw-color — standalone OAuth completion page has no app theme tokens. */
      svg { width: 80px; height: 80px; color: #22c55e; }
      h1 { margin: 0; font-size: 20px; line-height: 1.25; }
    </style>
  </head>
  <body>
    <main role="status" aria-live="polite">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="m9 12 2 2 4-4" />
      </svg>
      <h1>${connectionDoneMessage}</h1>
    </main>
    <script>
      ${persistCompletion}
      setTimeout(() => window.close(), 2000);
      window.opener?.postMessage(${completionMessage}, window.location.origin);
      ${notifyUiOrigins}
    </script>
  </body>
</html>`;
}

export function createOpenAiAppsChallengeHandler(
  getToken: () => string | undefined = () =>
    getAppConfig().openAiApps.challengeToken,
) {
  return defineEventHandler((event: H3Event) => {
    setResponseHeader(event, "Cache-Control", "no-store");
    const mountedPathname = (event.context as Record<string, unknown>)
      ._mountedPathname;
    const pathname =
      typeof mountedPathname === "string"
        ? mountedPathname
        : getRequestURL(event).pathname;
    if (pathname !== "/.well-known/openai-apps-challenge") {
      setResponseStatus(event, 404);
      return "";
    }
    if (getMethod(event) !== "GET") {
      setResponseHeader(event, "Allow", "GET");
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }
    const token = getToken();
    if (!token) {
      setResponseStatus(event, 404);
      return "";
    }
    setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
    return token;
  });
}

/**
 * Sends a connect popup on to Builder with the waiting page's opener policy.
 * The framework's own policy would sever a popup that came from that page, and
 * its opener would read it as closed while the person is still signing in.
 */
export function redirectToBuilderAuthorization(
  event: H3Event,
  authorizationUrl: string,
): string {
  setResponseStatus(event, 302);
  setResponseHeader(event, "Cache-Control", "no-store");
  setResponseHeader(event, "Cross-Origin-Opener-Policy", "unsafe-none");
  setResponseHeader(event, "Location", authorizationUrl);
  return "";
}

export function createOAuthPopupWaitingHandler() {
  return defineEventHandler((event: H3Event) => {
    if (getMethod(event) !== "GET") {
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }
    const completingWorkspaceConnection =
      getRequestURL(event).searchParams.get("complete") ===
      "workspace-connection";
    const resumeId = getRequestURL(event).searchParams.get("resume");
    const acceptLanguage = getHeader(event, "accept-language");
    const locale = resolveLocaleFromRequest(
      acceptLanguage ? { acceptLanguage } : {},
    ).locale;
    const connectionDoneMessage =
      mcpSettingsMessagesForLocale(locale).mcpOAuthConnectionDone;
    setResponseHeader(event, "Content-Type", "text/html; charset=utf-8");
    setResponseHeader(
      event,
      "Cache-Control",
      completingWorkspaceConnection ? "no-store" : "public, max-age=300",
    );
    setResponseHeader(
      event,
      "Content-Security-Policy",
      completingWorkspaceConnection
        ? "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'"
        : "default-src 'none'; frame-ancestors 'none'",
    );
    setResponseHeader(event, "X-Frame-Options", "DENY");
    if (completingWorkspaceConnection) {
      setResponseHeader(event, "Content-Language", locale);
    }
    // The inert waiting page opts out of COOP (`unsafe-none`) so the opener can
    // replace it with the provider URL; that only works while the opener sends
    // no COOP or `same-origin-allow-popups` (security-headers.ts), because an
    // opener sending `same-origin` severs the popup here and leaves it blank.
    //
    // The completion page must not opt out: its script posts the
    // `agent-native:workspace-connection-complete` message to `window.opener`,
    // and a COOP value that differs from the opener's severs that handle first
    // (the popup reaches "Connection done" with `window.opener === null`, so
    // the add-account dialog never closes). Match
    // the framework pages instead.
    setResponseHeader(
      event,
      "Cross-Origin-Opener-Policy",
      completingWorkspaceConnection
        ? "same-origin-allow-popups"
        : "unsafe-none",
    );
    return completingWorkspaceConnection
      ? oauthPopupCompletionHtml(
          locale,
          connectionDoneMessage,
          resumeId && OAUTH_POPUP_RESUME_ID.test(resumeId)
            ? resumeId
            : undefined,
        )
      : OAUTH_POPUP_WAITING_HTML;
  });
}

/**
 * External-agent connection routes: OAuth metadata and the connect page,
 * device flow and token subroutes when connect is on, and the public identity
 * route either way.
 */
export function mountMcpConnectRoutes(
  app: H3AppShim,
  mcpConnect: ResolvedCoreRoutesMcp,
): void {
  const mcpConnectOpts = {
    appId: mcpConnect.appId,
    appName: mcpConnect.appName,
    serverName: mcpConnect.serverName,
    connect: mcpConnect.connect,
  };
  if (mcpConnect.connect) {
    app.use(
      "/.well-known/oauth-protected-resource",
      defineEventHandler((event: H3Event) =>
        handleMcpOAuthProtectedResourceMetadata(event),
      ),
    );
    app.use(
      "/.well-known/oauth-authorization-server",
      defineEventHandler((event: H3Event) =>
        handleMcpOAuthAuthorizationServerMetadata(event),
      ),
    );
    app.use(
      "/.well-known/openid-configuration",
      defineEventHandler((event: H3Event) =>
        handleMcpOAuthAuthorizationServerMetadata(event),
      ),
    );
    for (const mcpRoutePrefix of MCP_ROUTE_PREFIXES) {
      app.use(
        `${mcpRoutePrefix}/oauth`,
        defineEventHandler(async (event: H3Event) => {
          const subpath = event.url?.pathname || "";
          return handleMcpOAuth(event, subpath, {
            appId: mcpConnect.appId,
            appName: mcpConnect.appName,
          });
        }),
      );
    }

    // Frictionless external-agent connection. A logged-in user mints a
    // per-user, scoped, revocable MCP bearer token here — via the browser
    // Connect page or the OAuth-style device-code flow a CLI drives — so
    // they never copy a shared deployment secret. The handler resolves the
    // browser session itself and serves its own login form (like /open)
    // for the page + unauth device endpoints; the /token, /device/authorize,
    // /tokens, /tokens/revoke subpaths require a session and 401 without it.
    // The auth guard bypasses ONLY the page + identity + device/start +
    // device/poll (see createAuthGuardFn in auth.ts).
    for (const mcpRoutePrefix of MCP_ROUTE_PREFIXES) {
      app.use(
        `${mcpRoutePrefix}/connect`,
        defineEventHandler(async (event: H3Event) => {
          // The framework strips the mount prefix from event.url.pathname,
          // so what remains is the subpath after `/connect` (e.g. `/token`,
          // `/device/start`, or `` for the page itself).
          const subpath = event.url?.pathname || "";
          return handleMcpConnect(event, subpath, mcpConnectOpts);
        }),
      );
    }
  } else {
    // Settings and share dialogs take the server name and MCP URL from
    // here, and still show them when the connect page and its token flows
    // are off.
    for (const mcpRoutePrefix of MCP_ROUTE_PREFIXES) {
      app.use(
        `${mcpRoutePrefix}/connect/identity`,
        defineEventHandler((event: H3Event) =>
          handleMcpConnect(event, "/identity", mcpConnectOpts),
        ),
      );
      app.use(
        `${mcpRoutePrefix}/connect/llms.txt`,
        defineEventHandler((event: H3Event) =>
          handleMcpConnect(event, "/llms.txt", mcpConnectOpts),
        ),
      );
    }
  }
}

// Each image module loads on the first request for its route. The OG image
// module embeds its background image, over a megabyte of source, and loading
// it while the routes mount would cost every cold instance its first request.
// A failed load isn't kept, so the route's next request tries again.
export function mountImageRoutes(
  app: H3AppShim,
  routePrefix: string = FRAMEWORK_ROUTE_PREFIX,
): void {
  app.use(
    `${routePrefix}/og-image.png`,
    lazyRouteHandler(async () => {
      const { createAgentNativeOgImageHandler } =
        await import("./social-og-image.js");
      return createAgentNativeOgImageHandler();
    }),
  );

  // Signed, content-only recap PNG images. POST (authenticated with the
  // same `agent-native connect` bearer token the action surface accepts)
  // stores a PNG and returns a public image URL; GET <token>.png serves
  // the opaque bytes anonymously so GitHub's camo proxy can inline a recap
  // screenshot into a private-repo PR comment. Mounted as a prefix so it
  // owns both `/_agent-native/recap-image` (POST) and
  // `/_agent-native/recap-image/<token>.png` (GET).
  app.use(
    `${routePrefix}/recap-image`,
    lazyRouteHandler(async () => {
      const { createRecapImageHandler } =
        await import("./recap-image-route.js");
      return createRecapImageHandler();
    }),
  );
}

type RouteHandler = (event: H3Event) => unknown;

// h3's `defineLazyEventHandler` keeps any rejected load, which would fail the
// route for the rest of the instance's life. This one retries a handler that
// failed to build or a module Node couldn't find or read. A module whose
// evaluation threw stays failed, because Node keeps that error.
function lazyRouteHandler(load: () => Promise<RouteHandler>) {
  let loaded: Promise<RouteHandler> | undefined;
  return defineEventHandler(async (event: H3Event) => {
    const handler = await (loaded ??= load().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    }));
    return handler(event);
  });
}

export function mountApplicationStateRoutes(
  nitroApp: any,
  routePrefix: string = FRAMEWORK_ROUTE_PREFIX,
  app: H3AppShim = getH3App(nitroApp),
  options: {
    anonymousOwner?: AppStateAnonymousOwnerResolver;
    readFilter?: AppStateReadFilter;
  } = {},
): void {
  // Hand the handlers the app's anonymous owner resolver; they consult it only
  // when the request has no session.
  const withAnonymousOwner = (event: H3Event) => {
    if (options.anonymousOwner && event.context) {
      event.context[APP_STATE_ANONYMOUS_OWNER_CONTEXT_KEY] =
        options.anonymousOwner;
    }
  };
  app.use(
    `${routePrefix}/application-state/compose`,
    defineEventHandler(async (event: H3Event) => {
      withAnonymousOwner(event);
      const id =
        (event.url?.pathname || "").replace(/^\/+/, "").split("/")[0] || "";
      if (event.context) {
        event.context.params = { ...event.context.params, id };
      }
      const method = getMethod(event);
      if (!id) {
        if (method === "GET") return listComposeDrafts(event);
        if (method === "DELETE") return deleteAllComposeDrafts(event);
      } else {
        if (method === "GET") return getComposeDraft(event);
        if (method === "PUT") return putComposeDraft(event);
        if (method === "PATCH") return saveComposeDraft(event);
        if (method === "DELETE") return deleteComposeDraft(event);
      }
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }),
  );

  app.use(
    `${routePrefix}/application-state`,
    defineEventHandler(async (event: H3Event) => {
      const key =
        (event.url?.pathname || "").replace(/^\/+/, "").split("/")[0] || "";
      if (key === "compose") return;
      if (options.readFilter && getMethod(event) === "GET") {
        event.context[APP_STATE_READ_FILTER_CONTEXT_KEY] = options.readFilter;
      }
      withAnonymousOwner(event);
      if (key === "") {
        if (getMethod(event) === "GET") return getStateMany(event);
        if (getMethod(event) === "POST") return putStateMany(event);
        return;
      }
      if (event.context) {
        event.context.params = { ...event.context.params, key };
      }
      const method = getMethod(event);
      if (method === "GET") return getState(event);
      if (method === "PUT") return putState(event);
      if (method === "PATCH") return compareAndSetState(event);
      if (method === "DELETE") return deleteState(event);
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }),
  );
}

export function createCoreRoutesPlugin(
  options: CoreRoutesPluginOptions = {},
): NitroPluginDef {
  const googleOAuthCallbackPaths = normalizeGoogleOAuthCallbackPaths(
    options.googleOAuthCallbackPaths,
  );
  const sseMaxDurationMs = validateSseMaxDurationMs(
    options.sseMaxDurationMs,
    "sseMaxDurationMs",
  );
  const googleOAuthCredentialMode =
    options.googleOAuthCredentialMode ?? "managed";
  const googleOAuthManagedConnection =
    options.googleOAuthManagedConnection ?? "unknown";
  return async (nitroApp: any) => {
    markDefaultPluginProvided(nitroApp, "core-routes");
    registerFeatureFlags([BUILDER_CREDIT_USAGE_REPORTING_FLAG]);
    // No-op when called from inside the bootstrap (auto-mount path).
    // Otherwise wait so other default plugins finish mounting first.
    let resolveInit: () => void = () => {};
    let rejectInit: (error: unknown) => void = () => {};
    const initPromise = new Promise<void>((resolve, reject) => {
      resolveInit = resolve;
      rejectInit = reject;
    });
    let resolveBuilderSignupReady: () => void = () => {};
    let rejectBuilderSignupReady: (error: unknown) => void = () => {};
    let builderSignupReadySettled = false;
    const builderSignupReadyPromise = new Promise<void>((resolve, reject) => {
      resolveBuilderSignupReady = () => {
        if (builderSignupReadySettled) return;
        builderSignupReadySettled = true;
        resolve();
      };
      rejectBuilderSignupReady = (error: unknown) => {
        if (builderSignupReadySettled) return;
        builderSignupReadySettled = true;
        reject(error);
      };
    });
    trackPluginInit(nitroApp, initPromise, {
      paths: [FRAMEWORK_ROUTE_PREFIX, "/mcp", "/.well-known"],
      // Liveness and BYOA auth routes are mounted before the DB-dependent
      // bootstrap below. The broad core entry must not hold those routes while
      // an unrelated migration or connection pool is unavailable.
      excludedPaths: [
        `${FRAMEWORK_ROUTE_PREFIX}/ping`,
        `${FRAMEWORK_ROUTE_PREFIX}/health`,
        `${FRAMEWORK_ROUTE_PREFIX}/identity`,
        `${FRAMEWORK_ROUTE_PREFIX}/oauth/popup`,
        `${FRAMEWORK_ROUTE_PREFIX}/embed/start`,
        `${FRAMEWORK_ROUTE_PREFIX}/application-state`,
        "/.well-known/openai-apps-challenge",
        ...FRAMEWORK_AUTH_EARLY_PATHS,
      ],
    });
    trackPluginInit(nitroApp, builderSignupReadyPromise, {
      paths: [BUILDER_SIGNUP_EXPERIMENT_PATH],
    });
    const builderSignupExperiment = createBuilderSignupExperiment({
      getSession,
      sameOrigin: isSameOriginConnect,
      activate: async (event, session, owner) => {
        const authorization = await authorizeBuilderConnectScope(
          event,
          session.email,
          null,
        );
        if ("deny" in authorization)
          return { ok: false, code: authorization.deny.reason };
        const result = await activateBuilderAccount(event, {
          ownerEmail: session.email,
          session,
          provisioningToken: signBuilderProvisioningToken(
            session.email,
            session.token ?? "",
          ),
          requestedScope: null,
          member: authorization.member,
          connectAttemptId: null,
          tracking: getBuilderSignupTrackingIdentity(),
          newAccountOnly: true,
          signupActivationReceipt: `${owner.experimentId}:${owner.attempt}`,
        });
        if (result.ok) return result;
        return {
          ok: false,
          code: result.code ?? result.reason,
          message: result.message,
        };
      },

      reconcile: reconcileBuilderSignupActivation,
    });
    setBuilderSignupVerifiedStarter(async (event, session) => {
      await awaitFrameworkReadyWithinDeadline(builderSignupReadyPromise);
      return builderSignupExperiment.startVerifiedSignup(event, session);
    });
    try {
      const P = FRAMEWORK_ROUTE_PREFIX;
      mountUiActionCapabilityRoute(nitroApp, P);
      getH3App(nitroApp).use(
        `${P}/automations/email-unsubscribe`,
        createAutomationFailureUnsubscribeHandler(),
      );
      getH3App(nitroApp).use(
        "/.well-known/openai-apps-challenge",
        createOpenAiAppsChallengeHandler(),
      );
      markFrameworkRoutesReadyBeforeBootstrap(nitroApp, [
        ...(!options.disablePing ? [`${P}/ping`] : []),
        ...(!options.disableHealth ? [`${P}/health`] : []),
        `${P}/identity`,
        `${P}/oauth/popup`,
        ...(!options.disableEmbedRoute ? [`${P}/embed/start`] : []),
        ...(!options.disableAppState ? [`${P}/application-state`] : []),
        "/.well-known/openai-apps-challenge",
      ]);

      // Keep the framework-owned S3-compatible provider available even when an
      // app does not mount the optional onboarding plugin. The settings CTA and
      // the upload route share this registry. An app may register its own
      // provider under the conventional `s3` id, so preserve that explicit
      // registration instead of replacing it during core bootstrap. The
      // private-blob side gets the workspace and hosted private buckets.
      ensureS3FileUploadProvider();
      ensureS3PrivateBlobProviders();

      getH3App(nitroApp).use(
        `${P}/oauth/popup`,
        createOAuthPopupWaitingHandler(),
      );
      getH3App(nitroApp).use(
        `${P}/agent-engine/chatgpt-subscription/start`,
        privilegedRouteHandler(
          createChatGPTSubscriptionOAuthStartHandler(),
          everyRequest,
        ),
      );
      getH3App(nitroApp).use(
        CHATGPT_SUBSCRIPTION_CALLBACK_PATH,
        createChatGPTSubscriptionOAuthCallbackHandler(),
      );

      if (!options.disableAppState) {
        // Application state is part of the client bootstrap contract. Register
        // it before optional plugin/bootstrap work so the first localization
        // write cannot fall through to the template router on a cold start.
        mountApplicationStateRoutes(nitroApp, P, undefined, {
          readFilter: options.applicationStateReadFilter,
          anonymousOwner: options.anonymousApplicationState
            ? options.anonymousOwner
            : undefined,
        });
      }

      // This response is a side-effect-free static contract used by the SSR
      // shell. Mount it before optional default-plugin/bootstrap work so a
      // browser's automatic rules fetch cannot inherit the cold-start wait.
      getH3App(nitroApp).use(
        `${P}/speculation-rules.json`,
        defineEventHandler((event) => {
          // `createH3SSRHandler` points the Speculation-Rules response header
          // here to prevent Cloudflare Speed Brain from injecting its own
          // edge prefetch rules. Keep this route public and side-effect free:
          // browsers may request it while parsing any SSR HTML document.
          setResponseHeader(
            event,
            "content-type",
            "application/speculationrules+json; charset=utf-8",
          );
          for (const [name, value] of Object.entries(
            resolveSsrCacheHeaders(),
          )) {
            setResponseHeader(event, name, value);
          }
          withoutSharedCacheWhenCookiesStaged(event, event.res.headers);
          return EMPTY_SPECULATION_RULES;
        }),
      );

      // Keep liveness independent from the rest of framework bootstrap. A
      // cold-start database failure must report a useful ping/health result,
      // not prevent these handlers from being registered at all.
      if (!options.disablePing) {
        getH3App(nitroApp).use(
          `${P}/ping`,
          defineEventHandler(async (event) => {
            const message = getAppConfig().app.pingMessage;
            const configuration =
              event.url?.searchParams.get("configuration") === "1" ||
              event.url?.searchParams.get("configuration") === "true";
            if (!configuration) return { message };

            const requirements = {
              ...(event.url?.searchParams.get("auth") === "0"
                ? { authEnabled: false }
                : {}),
              ...(event.url?.searchParams.get("database") === "0"
                ? { databaseRequired: false }
                : {}),
              requiredEnv: await loadRequiredEnv(),
            };
            return {
              message,
              configuration: getRuntimeConfigReport(process.env, requirements, {
                phase: "runtime",
                appName: getAppConfig().app.name,
                missingDeploySettings: getMissingDeploySettings(),
                includeSecretStrength: false,
              }),
            };
          }),
        );
      }

      if (!options.disableHealth) {
        // Registered before `/health` because h3 matches by prefix, and the
        // health handler would otherwise swallow this path.
        // Resolved once per process — the deployment's own CONFIGURED
        // canonical origin (never the current request's), so a probe result
        // can't be spoofed via a Host header, and matches what the callback
        // route itself builds (resolveOAuthRedirectUri / getAppUrl) for the
        // default sign-in callback path.
        const googleHealthOrigin = await (async () => {
          try {
            const { getAppProductionUrl } = await import("./app-url.js");
            return getAppProductionUrl();
          } catch (err) {
            console.warn(
              "[health] could not resolve configured origin for Google redirect URI probe:",
              err,
            );
            return undefined;
          }
        })();
        getH3App(nitroApp).use(
          `${P}/health/google`,
          defineEventHandler(async (event) => {
            setResponseHeader(event, "cache-control", "no-store");
            const googleRedirectUri = googleHealthOrigin
              ? `${googleHealthOrigin}${googleOAuthCallbackPaths[0]}`
              : undefined;
            const isManaged =
              event.url?.searchParams.get("client") === "managed";
            const result = isManaged
              ? googleOAuthManagedConnection === "not_applicable"
                ? {
                    status: "unconfigured" as const,
                    clientId: null,
                    mismatchedPairs: false,
                    credentialSource: "none" as const,
                    reason:
                      "this app does not expose deployment-level Google OAuth",
                    redirectUriStatus: "unknown" as const,
                    redirectUri: null,
                    checkedAt: Date.now(),
                  }
                : googleOAuthCredentialMode === "user"
                  ? {
                      status: "unconfigured" as const,
                      clientId: null,
                      mismatchedPairs: false,
                      credentialSource: "user" as const,
                      reason:
                        "user-scoped OAuth credentials are checked after authentication",
                      redirectUriStatus: "unknown" as const,
                      redirectUri: null,
                      checkedAt: Date.now(),
                    }
                  : await checkGoogleManagedCredential({
                      redirectUri: googleRedirectUri,
                    })
              : await checkGoogleSignInCredential({
                  redirectUri: googleRedirectUri,
                });
            // `invalid` is the fleet-wide outage shape: the deploy is up and
            // healthy while nobody can sign in. Page on it. A registered
            // client/secret with a mismatched redirect URI is the same
            // outage from the browser's side — Google rejects the callback
            // before this app ever sees a code — so page on that too. Gate
            // the managed pair's mismatch on managedConnection === "required":
            // an app that only declares managed OAuth as optional/unknown may
            // legitimately have no redirect URI registered for it yet.
            //
            // NOTE: mismatchedPairs:true together with
            // redirectUriStatus:"registered" is the EXPECTED shape for
            // managedConnection:"required" apps that intentionally run
            // sign-in and managed workspace OAuth as two different Google
            // clients — never page on mismatchedPairs alone.
            const shouldPage =
              result.status === "invalid" ||
              (result.redirectUriStatus === "mismatched" &&
                (!isManaged || googleOAuthManagedConnection === "required"));
            if (shouldPage) setResponseStatus(event, 503);
            return {
              ...result,
              callbackPaths: googleOAuthCallbackPaths,
              credentialMode: googleOAuthCredentialMode,
              managedConnection: googleOAuthManagedConnection,
            };
          }),
        );
        // Resolved once per process, not per request — this is the
        // deployment's own CONFIGURED canonical host (env var / first-party
        // template prodUrl / platform-injected URL), never the current
        // request's origin, or a mismatch could never be observed.
        const healthBaseUrlHost = await (async () => {
          try {
            const { getAppProductionUrl } = await import("./app-url.js");
            return (
              new URL(getAppProductionUrl()).hostname.toLowerCase() || undefined
            );
          } catch (err) {
            console.warn(
              "[health] could not resolve configured base URL host:",
              err,
            );
            return undefined;
          }
        })();
        getH3App(nitroApp).use(
          `${P}/health`,
          defineEventHandler(async (event) => {
            setResponseHeader(event, "cache-control", "no-store");
            const schema =
              event.url?.searchParams.get("schema") === "1" ||
              event.url?.searchParams.get("schema") === "true";
            const strict =
              event.url?.searchParams.get("strict") === "1" ||
              event.url?.searchParams.get("strict") === "true" ||
              getAppConfig().app.healthStrictSchema;
            const pressure =
              event.url?.searchParams.get("pressure") === "1" ||
              event.url?.searchParams.get("pressure") === "true";
            const result = await runDbHealthProbe(getDbExec, {
              schema,
              pressure,
            });
            if (strict && !result.ready) setResponseStatus(event, 503);
            const requestHost =
              getRequestURL(event).hostname.toLowerCase() || undefined;
            return {
              ...result,
              auth: {
                baseUrlHost: healthBaseUrlHost,
                requestHost,
                hostMismatch: Boolean(
                  healthBaseUrlHost &&
                  requestHost &&
                  healthBaseUrlHost !== requestHost,
                ),
              },
              // Informational only — an unconfigured webhook never fails
              // health. It answers "would the next chat outage page anyone",
              // since chat-health-alert.ts silently no-ops without it.
              alerts: {
                chatHealthSlackWebhookConfigured: isSlackWebhookConfigured(),
              },
            };
          }),
        );
      }

      // Security headers, CORS, and the workspace-app handshake routes
      // (`/identity`, `/embed/start`) are registered here, before
      // `awaitBootstrap`, on the same precedent as `/ping` and `/health`
      // above: a cold function makes the desktop/mobile shell's embed
      // handshake wait on the whole DB-dependent bootstrap chain below for
      // no reason, when nothing here needs it — only lazy singletons
      // (getDbExec, getBetterAuth, getAppConfig, readCorsAllowedOrigins)
      // that initialize on first use. h3 dispatches middleware in
      // registration order, so security headers and CORS must be mounted
      // before these routes, not after.

      // Security response headers — emitted on every framework response.
      // Mounted before route handlers so 4xx/5xx error pages also carry the
      // headers. Routes that need to tighten a specific header override via
      // setResponseHeader.
      const { createSecurityHeadersMiddleware } =
        await import("./security-headers.js");
      getH3App(nitroApp).use(createSecurityHeadersMiddleware());

      // CORS for framework routes. Desktop tray apps (Tauri/Electron) run on
      // their own dev origin (e.g. localhost:1420) and make credentialed
      // requests against the template's server at a different port. We echo
      // the exact origin + Allow-Credentials so same-site localhost ports
      // can cross-send cookies.
      const allowlist = readCorsAllowedOrigins();
      getH3App(nitroApp).use(
        defineEventHandler((event) => {
          const pathname = stripAppBasePath(
            event.url?.pathname ??
              String(event.node?.req?.url ?? event.path ?? "/").split("?")[0],
          );
          if (!pathname.startsWith(P) && !pathname.startsWith("/api/")) return;
          const readRequestHeader = (name: string): string | undefined => {
            const lower = name.toLowerCase();
            const raw =
              (event as any).node?.req?.headers?.[lower] ??
              (event as any).node?.req?.headers?.[name];
            if (Array.isArray(raw)) return raw[0];
            if (typeof raw === "string") return raw;
            return getHeader(event, name) ?? undefined;
          };
          const origin = readRequestHeader("origin");
          const method = getMethod(event);
          const requestedHeaders = readRequestHeader(
            "access-control-request-headers",
          );
          const requestedHeaderNames = String(requestedHeaders ?? "")
            .toLowerCase()
            .split(",")
            .map((header) => header.trim());
          const mcpEmbedCorsRequest =
            isMcpEmbedCorsOrigin(origin) &&
            (requestedHeaderNames.includes(EMBED_TARGET_HEADER.toLowerCase()) ||
              requestedHeaderNames.includes(EMBED_TRANSPLANT_HEADER) ||
              Boolean(readRequestHeader(EMBED_TARGET_HEADER)) ||
              Boolean(readRequestHeader(EMBED_TRANSPLANT_HEADER)) ||
              Boolean(readRequestHeader("authorization")));

          // Decide whether this origin is allowed. We never fall back to the
          // first allowlist entry — that previously echoed `Access-Control-
          // Allow-Origin: <unrelated-allowed-origin>` for disallowed callers,
          // which is permissive enough that some clients followed through.
          const allowedOrigin = mcpEmbedCorsRequest
            ? origin
            : getAllowedCorsOrigin(origin, {
                allowedOrigins: allowlist,
                allowAnyOriginWhenNoAllowlist: false,
              });

          // Reject preflights from disallowed cross-origin callers BEFORE
          // returning 204. Previously the OPTIONS short-circuit returned 204
          // with no ACAO header, which the browser then treats as a CORS
          // failure — but also short-circuited any further checks. Now we
          // explicitly 403 disallowed cross-origin preflights.
          if (method === "OPTIONS") {
            if (origin && !allowedOrigin) {
              setResponseStatus(event, 403);
              return "";
            }
            if (allowedOrigin) {
              setResponseHeader(
                event,
                "Access-Control-Allow-Origin",
                allowedOrigin,
              );
              setResponseHeader(event, "Vary", "Origin");
              if (shouldAllowMcpEmbedCredentials(allowedOrigin)) {
                setResponseHeader(
                  event,
                  "Access-Control-Allow-Credentials",
                  "true",
                );
              }
              setResponseHeader(
                event,
                "Access-Control-Allow-Methods",
                "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS",
              );
              setResponseHeader(
                event,
                "Access-Control-Allow-Headers",
                corsAllowHeadersFor(
                  requestedHeaders,
                  MCP_EMBED_CORS_ALLOW_HEADERS,
                ),
              );
            }
            setResponseStatus(event, 204);
            return "";
          }

          // Non-preflight requests: only set CORS response headers when we
          // have an allowed origin. Same-origin / no-origin requests fall
          // through without explicit CORS headers (browser treats them as
          // same-origin by default).
          if (!allowedOrigin) return;
          setResponseHeader(
            event,
            "Access-Control-Allow-Origin",
            allowedOrigin,
          );
          setResponseHeader(event, "Vary", "Origin");
          if (shouldAllowMcpEmbedCredentials(allowedOrigin)) {
            setResponseHeader(
              event,
              "Access-Control-Allow-Credentials",
              "true",
            );
          }
          setResponseHeader(
            event,
            "Access-Control-Allow-Methods",
            "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS",
          );
          setResponseHeader(
            event,
            "Access-Control-Allow-Headers",
            corsAllowHeadersFor(requestedHeaders, MCP_EMBED_CORS_ALLOW_HEADERS),
          );
          setResponseHeader(
            event,
            "Access-Control-Expose-Headers",
            AGENT_NATIVE_CORS_EXPOSE_HEADERS,
          );
        }),
      );

      // Cross-app SSO ("Sign in with Agent-Native") — CLIENT side. `/login`
      // 302s to the identity hub;
      // `/callback` verifies the hub-issued A2A-signed identity JWT and JIT-
      // links the verified email into this app's local Better Auth store. The
      // handler fails closed unless direct web SSO is configured or the
      // packaged Desktop SSO Canary requests a canonical Agent-Native app.
      // Mounting the handler unconditionally lets that request-scoped decision
      // work.
      getH3App(nitroApp).use(
        `${P}/identity`,
        defineEventHandler(async (event: H3Event) => {
          // Framework strips the mount prefix; what remains is the subpath
          // after `/identity` (e.g. `/login`, `/callback`).
          const subpath = event.url?.pathname || "";
          return handleIdentitySso(event, subpath);
        }),
      );

      if (!options.disableEmbedRoute) {
        // One-time ticket launcher for MCP Apps that embed the full React app.
        // The ticket is minted by an authenticated MCP tool call and exchanged
        // here for a short-lived browser session cookie + bearer fallback.
        getH3App(nitroApp).use(
          `${P}/embed/start`,
          createEmbedStartRouteHandler({ getExistingSession: getSession }),
        );
      }

      await awaitBootstrap(nitroApp);

      const runBootDatabaseWork = shouldRunCoreRouteBootDatabaseWork();
      const { persistedEnvVars, builderDisconnected } = runBootDatabaseWork
        ? await readLegacyCoreRouteInitSettings()
        : { persistedEnvVars: null, builderDisconnected: null };

      // Legacy cleanup: key saves now go to scoped app_secrets rows. Do not
      // rehydrate the old deployment-global `persisted-env-vars` row into
      // process.env; keep only the Builder scrub so stale leaked keys self-heal.
      try {
        if (persistedEnvVars) {
          const builderKeys = new Set<string>(BUILDER_ENV_KEYS);
          let scrubbed = 0;
          for (const k of Object.keys(persistedEnvVars)) {
            if (builderKeys.has(k)) {
              scrubbed++;
            }
          }
          if (scrubbed > 0) {
            try {
              const cleaned: Record<string, string> = {};
              for (const [k, v] of Object.entries(persistedEnvVars)) {
                if (!builderKeys.has(k)) cleaned[k] = v;
              }
              await putSetting("persisted-env-vars", cleaned, {
                global: true,
              });
              console.warn(
                `[core] Removed ${scrubbed} legacy BUILDER_* key(s) from persisted-env-vars.`,
              );
            } catch {
              // Couldn't rewrite the row — the skip-on-rehydrate above
              // is the load-bearing protection. We'll try again next boot.
            }
          }
        }
      } catch {
        // DB not ready yet — skip
      }

      // Honor Builder disconnect. Nitro's dev env-runner preserves
      // `process.env` across `.env` file reloads inside the same worker, so
      // deleting BUILDER_PRIVATE_KEY in the disconnect handler can bleed
      // back through an env-runner restart. We persist a
      // `builder-disconnected` flag in SQL and scrub BUILDER_* on every
      // plugin init while the flag is set. The flag is cleared by the
      // Builder cli-auth callback when the user re-connects.
      try {
        if (builderDisconnected) {
          for (const key of BUILDER_ENV_KEYS) {
            delete process.env[key];
          }
        }
      } catch {
        // DB not ready — skip; the disconnect flag will be enforced on the
        // next plugin boot once the settings table is reachable.
      }

      // Register framework-level secrets (OPENAI_API_KEY for composer voice
      // transcription, etc.). Each registration is guarded so templates that
      // already registered the same key win.
      registerFrameworkSecrets();
      registerBuiltinProviders();
      // Named for the destination it actually reaches: every configured
      // tracking provider (PostHog, Mixpanel, Amplitude, Agent-Native
      // Analytics, webhook), not just one of them.
      registerErrorCaptureProvider("tracking", (error, context) => {
        // Attribute to the in-flight request's user so server exceptions and
        // that same person's browser events share one `distinct_id`.
        const requestContext = hasRequestContext()
          ? getRequestContext()
          : undefined;
        captureException(error, {
          ...context,
          handled: context.handled ?? true,
          runtime: "node",
          source: "server",
          release: resolveServerRelease(),
          environment: resolveDeployEnvironment(),
          ...(requestContext?.userEmail
            ? { userId: requestContext.userEmail }
            : {}),
          ...(requestContext?.orgId ? { orgId: requestContext.orgId } : {}),
        });
      });
      wireRouteErrorCapture(nitroApp);
      registerBuiltinNotificationChannels();

      try {
        const { createObservabilityHandler } =
          await import("../observability/routes.js");
        const { ensureObservabilityTables } =
          await import("../observability/store.js");
        if (runBootDatabaseWork) ensureObservabilityTables().catch(() => {});
        getH3App(nitroApp).use(
          `${FRAMEWORK_ROUTE_PREFIX}/observability`,
          createObservabilityHandler(),
        );
      } catch {
        // Observability module not available — skip
      }

      // Audit log — durable, append-only record of who mutated what app data,
      // when, and (for the agent) in which run. Capture is automatic at the
      // action seam; here we just ensure the table exists and start the
      // retention purge. Best-effort so a missing DB never crashes boot.
      try {
        const { ensureAuditTables } = await import("../audit/store.js");
        const { startAuditCleanupJob } =
          await import("../audit/cleanup-job.js");
        if (runBootDatabaseWork) {
          ensureAuditTables().catch(() => {});
          startAuditCleanupJob();
        }
      } catch {
        // Audit module not available — skip
      }

      for (const provider of WORKSPACE_PROVIDER_OAUTH_PROVIDERS) {
        getH3App(nitroApp).use(
          `${P}/connections/oauth/${provider}/start`,
          privilegedRouteHandler(
            createWorkspaceProviderOAuthHandler(provider, "start"),
            everyRequest,
          ),
        );
        getH3App(nitroApp).use(
          `${P}/connections/oauth/${provider}/callback`,
          createWorkspaceProviderOAuthHandler(provider, "callback"),
        );
      }

      // Defense-in-depth CSRF check for state-changing /_agent-native/* routes
      // (see `csrf.ts` for the threat model and allowlist) is registered by
      // `getH3App()` itself (framework-request-handler.ts), synchronously, on
      // the very first call to `getH3App(nitroApp)` for this process — NOT
      // here. Registering it inside this plugin's own async init chain would
      // race against agent-chat-plugin's action-route registration (a
      // SEPARATE, independently-async-initialized Nitro plugin file in real
      // deployments): whichever plugin's `getH3App(nitroApp).use(...)` call
      // happened to resolve first would win the position in the middleware
      // array, and CSRF losing that race would let an action route match and
      // run before the CSRF check ever saw the request. Centralizing the
      // registration in `getH3App()`'s one-time bootstrap makes it the first
      // middleware any plugin's route can possibly land behind, regardless of
      // plugin init ordering.

      // Peer reachability + auth probe for the settings UI. Deliberately
      // separate from `${P}/agents` (discovery) — this route makes live
      // network calls to the peer, so it is session-gated and answers one
      // peer (`?url=`) or every registered peer (no query) via `discoverAgents`.
      //
      // MUST be mounted BEFORE `${P}/agents` below: h3's `.use()` matches by
      // path prefix, and that handler always returns a value (never calls
      // `next()`), so it would swallow `/agents/probe` requests before they
      // ever reached this route if registered second (same hazard as the A2A
      // `_process-task` route vs. its `/a2a` catch-all — see a2a/server.ts).
      getH3App(nitroApp).use(
        `${P}/agents/probe`,
        defineEventHandler(async (event) => {
          if (getMethod(event) !== "GET") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          const session = await getSession(event);
          if (!session?.email) {
            if (isSessionResolutionUnavailable(event))
              throw sessionResolutionUnavailableError();
            setResponseStatus(event, 401);
            return { error: "Authentication required" };
          }

          return runWithRequestContext(
            await resolveAgentRouteRequestContext(event, session.email),
            async () => {
              const { probePeerAgent, probeAllPeerAgents } =
                await import("./agent-peer-probe.js");
              const query = getRequestURL(event).searchParams;
              const urlParam = query.get("url");

              if (urlParam === null) {
                const selfAppId = query.get("selfAppId") ?? undefined;
                const { discoverAgents } = await import("./agent-discovery.js");
                const agents = await discoverAgents(selfAppId);
                const results = await probeAllPeerAgents(agents);
                return { results };
              }

              if (!urlParam.trim()) {
                setResponseStatus(event, 400);
                return { error: "url is required" };
              }

              const cardUrlParam = query.get("cardUrl");
              const cardUrl =
                cardUrlParam === null
                  ? undefined
                  : parseRemoteAgentUrl(cardUrlParam);
              if (cardUrlParam !== null && !cardUrl) {
                setResponseStatus(event, 400);
                return { error: "cardUrl must be an http or https URL" };
              }

              const authParam = query.get("auth");
              let auth: RemoteAgentAuth | undefined;
              if (authParam !== null) {
                try {
                  auth = parseRemoteAgentAuth(JSON.parse(authParam));
                } catch {
                  auth = undefined;
                }
                if (!auth) {
                  setResponseStatus(event, 400);
                  return {
                    error: "auth must be a valid hosted-agent reference",
                  };
                }
              }

              const kindParam = query.get("kind");
              let kind: RemoteAgentKind | undefined;
              if (kindParam !== null) {
                try {
                  kind = parseRemoteAgentKind(JSON.parse(kindParam));
                } catch {
                  kind = undefined;
                }
                if (!kind) {
                  setResponseStatus(event, 400);
                  return {
                    error:
                      "kind must be a valid hosted-agent provider reference",
                  };
                }
              }
              if (auth && kind) {
                setResponseStatus(event, 400);
                return { error: "auth and kind cannot be combined" };
              }

              const requiresSavedConnection =
                Boolean(auth) ||
                // The default Anthropic API host is the provider endpoint, so
                // its ID/key check is safe before the manifest is saved. Any
                // custom host still needs an existing scoped connection.
                Boolean(kind && !isAnthropicManagedAgentsApiUrl(urlParam));
              if (requiresSavedConnection) {
                const { discoverAgents } = await import("./agent-discovery.js");
                const savedAgents = await discoverAgents(
                  query.get("selfAppId") ?? undefined,
                );
                if (
                  !savedAgents.some((agent) =>
                    matchesSavedHostedAgentProbe(agent, {
                      url: urlParam,
                      ...(cardUrl ? { cardUrl } : {}),
                      ...(auth ? { auth } : {}),
                      ...(kind ? { kind } : {}),
                    }),
                  )
                ) {
                  setResponseStatus(event, 403);
                  return {
                    error:
                      "Credentialed probes require a saved hosted-agent connection.",
                  };
                }
              }

              const result = await probePeerAgent(
                {
                  id: "probe",
                  name: urlParam,
                  description: "",
                  url: urlParam,
                  color: "",
                  ...(cardUrl ? { cardUrl } : {}),
                  ...(auth ? { auth } : {}),
                  ...(kind ? { kind } : {}),
                },
                undefined,
                { verifyAuth: auth !== undefined || kind !== undefined },
              );

              // Reachability and auth are independent, but a malformed/SSRF-blocked
              // URL is a caller input error, not a peer that failed to answer — the
              // one case where the probe's "unreachable" result is reclassified into
              // a 400 instead of a 200 with `reachable: false`.
              if (result.error?.startsWith("SSRF blocked:")) {
                setResponseStatus(event, 400);
                return { url: urlParam, error: result.error };
              }

              return result;
            },
          );
        }),
      );

      // Agent discovery primitive — shared by headless CLI/A2A surfaces and
      // UI shells that need to show connected peer apps without depending on
      // the chat route namespace.
      getH3App(nitroApp).use(`${P}/agents`, createPublicRemoteAgentsHandler());

      // Polling
      getH3App(nitroApp).use(`${P}/poll`, createPollHandler());

      // Realtime subscribe-token mint (hosted gateway path)
      getH3App(nitroApp).use(
        `${P}/realtime-token`,
        createRealtimeTokenHandler(),
      );
      // Sharee visibility check for the hosted gateway
      getH3App(nitroApp).use(`${P}/can-see`, createGatewayAccessCheckHandler());

      // SSE
      if (!options.disableSSE) {
        // A serverless invocation holding this stream never ends on its own:
        // the platform kills it at its own ceiling, which recycles that
        // execution environment, and EventSource reconnects immediately — one
        // open tab becomes a steady stream of fresh cold containers. Refusing
        // up front with a bare 204 (EventSource treats any non-200 status as
        // terminal and does not auto-reconnect; 204 is the conventional "stop"
        // signal) costs nothing per invocation and lets the client's own
        // local-reconnect path (use-db-sync.ts) fall back to /poll instead,
        // reporting poll-live so subscribers keep their normal cadence.
        // Long-lived Node hosts and local dev are unaffected.
        //
        // Gated on the request itself, not only the runtime: `isServerlessRuntime()`
        // is a pool-sizing check that is also true under `netlify dev`
        // (NETLIFY_LOCAL, a long-lived local server) and on Cloudflare (one
        // isolate serving many concurrent requests, where in-process events
        // can still reach some streams) — a false positive there would
        // silently drop local SSE. `isProductionServerlessFunctionRuntime()`
        // excludes both. The `poll_live` param further limits the 204 to
        // requests from a client new enough to fall back to poll-live; an
        // older bundle's stream (already open, or opened before its next
        // reload) keeps streaming.
        const streamHandler = createPollEventsHandler(undefined, {
          maxDurationMs: sseMaxDurationMs,
        });
        const sseHandler = isProductionServerlessFunctionRuntime()
          ? defineEventHandler((event) => {
              if (
                getRequestURL(event).searchParams.get(
                  REALTIME_POLL_LIVE_QUERY_PARAM,
                ) === "1"
              ) {
                setResponseStatus(event, 204);
                return "";
              }
              return streamHandler(event);
            })
          : streamHandler;
        for (const route of resolveFrameworkSseRoutes(options.sseRoute)) {
          getH3App(nitroApp).use(route, sseHandler);
        }
      }

      // ─── Durable sandbox execution processor ─────────────────────────
      // Self-fired by run-code's background queue (see
      // coding-tools/sandbox/background.ts): the enqueueing request POSTs here
      // so the code executes in a FRESH invocation with its own budget instead
      // of riding the ~40s agent-loop wall. Authenticity is verified via the
      // shared HMAC internal-token scheme (same as the A2A / integration /
      // agent-teams processors) plus the atomic SQL claim inside
      // processQueuedSandboxExecution, which prevents double execution.
      getH3App(nitroApp).use(
        `${P}/sandbox/_process-execution`,
        defineEventHandler(async (event) => {
          if (getMethod(event) !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          const body = (await readBody(event).catch(() => null)) as {
            executionId?: unknown;
            taskId?: unknown;
          } | null;
          const executionId =
            body && typeof body.executionId === "string" && body.executionId
              ? body.executionId
              : body && typeof body.taskId === "string"
                ? body.taskId
                : "";
          if (!executionId) {
            setResponseStatus(event, 400);
            return { error: "executionId required" };
          }

          const { hasConfiguredA2ASecret, isTrustedLocalRequest } =
            await import("../a2a/auth-policy.js");
          if (hasConfiguredA2ASecret()) {
            const { verifyInternalToken, extractBearerToken } =
              await import("../integrations/internal-token.js");
            const token = extractBearerToken(getHeader(event, "authorization"));
            if (!verifyInternalToken(executionId, token ?? "")) {
              setResponseStatus(event, 401);
              return { error: "Invalid or expired processor token" };
            }
          } else if (!isTrustedLocalRequest(event)) {
            setResponseStatus(event, 503);
            return {
              error:
                "Sandbox execution processor not configured — set A2A_SECRET on this deployment (or A2A_ALLOW_UNSIGNED_INTERNAL=1 for trusted local dev).",
            };
          }

          try {
            const { processQueuedSandboxExecution } =
              await import("../coding-tools/sandbox/background.js");
            const result = await processQueuedSandboxExecution(executionId);
            return { ok: true, ...result };
          } catch (err) {
            console.error("[sandbox] _process-execution failed:", err);
            setResponseStatus(event, 500);
            return { error: "process-execution failed" };
          }
        }),
      );

      // ─── Durable sandbox execution sweep ──────────────────────────────
      // Backstop for lost dispatches and dead executors: re-drives queued rows
      // whose enqueue-time dispatch never landed and reclaims/reaps running
      // rows whose lease expired. Cheap (one indexed query per 2-min window;
      // a missing table short-circuits to a no-op) and best-effort — the
      // poll-time drain in run-code covers deployments where warm-instance
      // timers rarely fire.
      if (!shouldDisableInProcessSweeps()) {
        const stopSandboxExecutionSweep = startSandboxExecutionSweep();
        nitroApp.hooks?.hook?.("close", stopSandboxExecutionSweep);
      }

      getH3App(nitroApp).use(
        `${P}/debug/runtime`,
        defineEventHandler(async (event) => {
          setResponseHeader(event, "cache-control", "no-store");
          const session = await getSession(event);
          const productionLike =
            process.env.NODE_ENV?.trim() === "production" ||
            isProductionServerlessFunctionRuntime();
          if (!session?.email && productionLike) {
            setResponseStatus(event, 401);
            return { error: "Authentication required" };
          }
          const schema = await runDatabaseSchemaHealthCheck().catch((err) => ({
            ok: false,
            checked: false,
            missingTables: [],
            missingColumns: [],
            error: err instanceof Error ? err.message : String(err),
          }));
          return {
            ok: true,
            runtime: getRuntimeDebugFingerprint(),
            schema,
          };
        }),
      );

      mountImageRoutes(getH3App(nitroApp), P);

      mountBrowserSessionRoutes(nitroApp, { routePrefix: P });

      // Dev-mode DB admin (Supabase-Studio-like). Mounted unconditionally; every
      // handler self-gates on dev + localhost (the authoritative gate lives in
      // db-admin/routes.ts), so on a deployed / production app it always 403s.
      mountDbAdminRoutes(nitroApp, { routePrefix: P });

      const resolveBuilderOwnerContext = async (
        event: H3Event,
        mode?: "connect" | "callback",
      ): Promise<BuilderOwnerContext> =>
        resolveBuilderOwnerContextForRequest(
          event,
          { anonymousOwner: options.anonymousOwner },
          mode,
        );

      const builderStatusHandler = defineEventHandler(async (event) => {
        setResponseHeader(event, "Cache-Control", "no-store");
        const envStatus = getBuilderBrowserStatusForEvent(event);
        const ownerContext = await resolveBuilderOwnerContext(event);
        const userEmail = ownerContext.email;
        const signupConnectError = await getBuilderSignupConnectError(
          event,
          ownerContext.session?.userId,
        );
        const provisioningToken =
          userEmail &&
          ownerContext.session?.token &&
          isBuilderAccountProvisioningEnabled()
            ? signBuilderProvisioningToken(
                userEmail,
                ownerContext.session.token,
              )
            : undefined;
        let connections: BuilderConnectionsStatus = {
          grants: {},
          canConnect: { org: false, personal: false },
        };
        // Every response names which connection is in effect for this caller
        // (`effective`) alongside the grants that exist, so the UI can show
        // the organization and personal connections as separate rows.
        const withConnectToken = <
          T extends {
            connectUrl: string;
            configured?: boolean;
            agentNativeProvisioningEnabled?: boolean;
            anStudioLinkPending?: boolean;
          },
        >(
          status: T,
          effective: BuilderEffectiveConnection | null = null,
        ): T &
          BuilderConnectionsStatus & {
            effective: BuilderEffectiveConnection | null;
          } => {
          const withConnections = {
            ...status,
            ...(status.anStudioLinkPending ? { configured: false } : {}),
            ...connections,
            effective,
            ...(signupConnectError && status.configured !== true
              ? { connectError: signupConnectError }
              : {}),
          };
          if (!userEmail) return withConnections;
          return {
            ...withConnections,
            agentNativeProvisioningEnabled:
              status.agentNativeProvisioningEnabled &&
              Boolean(provisioningToken),
            agentNativeProvisioningToken: provisioningToken,
            connectUrl: appendBuilderConnectToken(status.connectUrl, userEmail),
          };
        };

        // Pass the user's active orgId so status reads can fall back to
        // org-scoped credentials and branch project IDs. Without it, an
        // admin's org-scope OAuth result is invisible to every other org
        // member's status poller and the UI would show "not connected" forever
        // even though the chat actually resolves the org-shared credential.
        let orgId: string | null = null;
        let orgRole: string | null = null;
        if (!ownerContext.anonymous) {
          try {
            const { getOrgContext } = await import("../org/context.js");
            const orgCtx = await getOrgContext(event);
            orgId = orgCtx.orgId ?? null;
            orgRole = orgCtx.role ?? null;
          } catch (error) {
            if (!isMissingOrganizationTableError(error)) throw error;
          }
        }
        connections = await resolveBuilderConnectionsStatus({
          ownerEmail: ownerContext.anonymous ? null : userEmail,
          orgId,
          role: orgRole,
        });

        return runWithRequestContext(
          { userEmail, orgId: orgId ?? undefined },
          async () => {
            const requestUrl = getFrameworkRouteRequestUrl(event);
            const connectAttemptId = requestUrl.searchParams.get(
              BUILDER_CONNECT_ATTEMPT_PARAM,
            );
            await prefetchSecrets([
              ...BUILDER_BRANCH_PROJECT_ID_SECRET_KEYS,
              ...BUILDER_STATUS_LEGACY_CREDENTIAL_KEYS,
              ...BUILDER_CREDENTIAL_KEYS,
            ]);
            const projectId = await resolveBuilderBranchProjectId();
            const requestStatus = {
              ...envStatus,
              builderEnabled: !!projectId,
              branchProjectIdConfigured: !!projectId,
              branchProjectId: projectId || undefined,
              ...(userEmail &&
              (await getSetting(anStudioLinkPendingKey(userEmail)))
                ? { anStudioLinkPending: true }
                : {}),
            };

            if (
              userEmail &&
              connectAttemptId &&
              (await getSetting(
                getAnStudioLinkedKey(userEmail, connectAttemptId),
              ))
            ) {
              return withConnectToken({
                ...requestStatus,
                anStudioLinked: true,
              });
            }

            // Surface a recent OAuth callback failure before reporting a
            // deployment fallback as "connected"; otherwise a failed personal
            // connect attempt on a deploy that also has BUILDER_PRIVATE_KEY set
            // looks successful even though the user's credentials were not saved.
            try {
              if (userEmail) {
                const errKey = getBuilderConnectErrorKey(
                  userEmail,
                  connectAttemptId,
                );
                const errRow = await getSetting(errKey);
                const errorDisposition = getBuilderConnectErrorDisposition(
                  errRow,
                  connectAttemptId,
                );
                if (
                  errRow &&
                  typeof errRow.message === "string" &&
                  errorDisposition
                ) {
                  if (errorDisposition === "legacy") {
                    await deleteSetting(errKey).catch(() => {});
                  }
                  return withConnectToken({
                    ...requestStatus,
                    configured: false,
                    privateKeyConfigured: false,
                    publicKeyConfigured: false,
                    userId: undefined,
                    orgName: undefined,
                    orgKind: undefined,
                    subscription: undefined,
                    subscriptionLevel: undefined,
                    subscriptionName: undefined,
                    isEnterprise: undefined,
                    isFreeAccount: undefined,
                    connectError: {
                      message: errRow.message as string,
                      at:
                        typeof errRow.at === "number"
                          ? (errRow.at as number)
                          : Date.now(),
                      ...(typeof errRow.code === "string"
                        ? { code: errRow.code }
                        : {}),
                    },
                  });
                }
              }
            } catch {
              // settings store unavailable — fall through
            }

            if (userEmail) {
              try {
                const requestAuthorization =
                  await resolveBuilderRequestAuthorization({
                    requiredScope: BUILDER_OAUTH_SCOPE,
                    legacyCredentialKeys: BUILDER_STATUS_LEGACY_CREDENTIAL_KEYS,
                  });
                if (requestAuthorization?.source === "oauth") {
                  const keyStatus = await resolveOAuthCustodyBuilderKeyStatus({
                    role: orgRole,
                  });
                  const oauthSource =
                    requestAuthorization.oauthScope === "org"
                      ? ("org" as const)
                      : ("user" as const);
                  return withConnectToken(
                    {
                      ...requestStatus,
                      configured: true,
                      credentialSource: oauthSource,
                      canDisconnect:
                        oauthSource === "user" ||
                        isBuilderOrgManagerRole(orgRole),
                      privateKeyConfigured: keyStatus.privateKeyConfigured,
                      publicKeyConfigured: keyStatus.publicKeyConfigured,
                      keyLookupFailed: keyStatus.keyLookupFailed,
                      optionalMetadataLookupFailure:
                        keyStatus.optionalMetadataLookupFailure,
                      orgName: keyStatus.orgName,
                      spaces: [],
                    },
                    builderEffectiveConnectionFor(oauthSource),
                  );
                }
                if (
                  requestAuthorization?.legacyCredentialKey ===
                  "BUILDER_CMS_PRIVATE_KEY"
                ) {
                  return withConnectToken(
                    {
                      ...requestStatus,
                      configured: true,
                      credentialSource: "user" as const,
                      privateKeyConfigured: true,
                      publicKeyConfigured: false,
                      spaces: [],
                    },
                    "personal",
                  );
                }
              } catch (error) {
                return withConnectToken({
                  ...requestStatus,
                  configured: false,
                  credentialSource: "user" as const,
                  canDisconnect: false,
                  privateKeyConfigured: false,
                  publicKeyConfigured: false,
                  builderReauthorizationRequired:
                    isBuilderReauthorizationRequired(error),
                  connectError: {
                    message:
                      error instanceof CredentialStoreUnavailableError
                        ? "Builder connection status could not be read. Retry in a moment."
                        : error instanceof Error
                          ? error.message
                          : "Builder access expired. Sign in to Builder.io again.",
                    at: Date.now(),
                  },
                });
              }
            }

            // Read request-scoped Builder credentials first; deploy env is only
            // the fallback. This keeps a root/local BUILDER_PRIVATE_KEY from
            // blocking a user from connecting their own Builder account.
            try {
              const {
                resolveBuilderCredentialsDetailed,
                getBuilderCredentialAuthFailure,
              } = await import("./credential-provider.js");
              const creds = await resolveBuilderCredentialsDetailed();
              const credentialSource = creds.source;
              if (creds.lookupFailed) {
                return withConnectToken({
                  ...requestStatus,
                  configured: false,
                  privateKeyConfigured: false,
                  publicKeyConfigured: false,
                  userId: undefined,
                  orgName: undefined,
                  orgKind: undefined,
                  subscription: undefined,
                  subscriptionLevel: undefined,
                  subscriptionName: undefined,
                  isEnterprise: undefined,
                  isFreeAccount: undefined,
                  credentialSource: credentialSource ?? undefined,
                  canDisconnect: false,
                  keyLookupFailed: true,
                  ...(creds.optionalMetadataLookupFailure
                    ? {
                        optionalMetadataLookupFailure:
                          creds.optionalMetadataLookupFailure,
                      }
                    : {}),
                });
              }
              const authFailure = await getBuilderCredentialAuthFailure(creds);
              if (authFailure) {
                return withConnectToken({
                  ...requestStatus,
                  configured: false,
                  privateKeyConfigured: false,
                  publicKeyConfigured: false,
                  userId: undefined,
                  orgName: undefined,
                  orgKind: undefined,
                  subscription: undefined,
                  subscriptionLevel: undefined,
                  subscriptionName: undefined,
                  isEnterprise: undefined,
                  isFreeAccount: undefined,
                  credentialSource: credentialSource ?? undefined,
                  canDisconnect: false,
                  // Surface durable credential rejection separately from
                  // one-shot OAuth callback failures. The reconnect UI keeps
                  // polling through authError while the user chooses a new
                  // Builder space; connectError means the active callback itself
                  // failed and should stop the flow.
                  authError: {
                    message: authFailure.message,
                    at: authFailure.at,
                  },
                });
              }
              if (hasUsableBuilderCredentialPair(creds)) {
                // Best-effort: surface the real space name(s) from Builder's
                // Admin API. Stay NON-BLOCKING — return whatever is cached now
                // and refresh in the background for the next poll. Falls back
                // to orgName until the cache warms.
                let spaces: Array<{ id: string; name: string }> | undefined;
                try {
                  const { getCachedBuilderSpaces, listBuilderSpaces } =
                    await import("./builder-space.js");
                  const privateKey = creds.privateKey;
                  const cachedSpaces = getCachedBuilderSpaces(privateKey);
                  if (cachedSpaces && cachedSpaces.length > 0) {
                    spaces = cachedSpaces;
                  }
                  if (!cachedSpaces) {
                    // Warm the cache without blocking this response.
                    void listBuilderSpaces(privateKey).catch(() => {});
                  }
                } catch {
                  // Admin API helper unavailable — leave spaces undefined.
                }
                return withConnectToken(
                  {
                    ...requestStatus,
                    configured: true,
                    privateKeyConfigured: true,
                    publicKeyConfigured: !!creds.publicKey,
                    userId: creds.userId || envStatus.userId,
                    orgName: creds.orgName || envStatus.orgName,
                    spaces,
                    orgKind: creds.orgKind || envStatus.orgKind,
                    subscription:
                      creds.subscription || envStatus.subscription || undefined,
                    subscriptionLevel:
                      creds.subscriptionLevel ||
                      envStatus.subscriptionLevel ||
                      undefined,
                    subscriptionName:
                      creds.subscriptionName ||
                      envStatus.subscriptionName ||
                      undefined,
                    isEnterprise:
                      creds.isEnterprise ?? envStatus.isEnterprise ?? undefined,
                    isFreeAccount:
                      creds.isFreeAccount ??
                      envStatus.isFreeAccount ??
                      undefined,
                    credentialSource: credentialSource ?? undefined,
                    keyLookupFailed: creds.lookupFailed,
                    optionalMetadataLookupFailure:
                      creds.optionalMetadataLookupFailure,
                    canDisconnect:
                      credentialSource === "user" ||
                      (credentialSource === "org" &&
                        isBuilderOrgManagerRole(orgRole)),
                  },
                  builderEffectiveConnectionFor(credentialSource),
                );
              }
            } catch {
              // A failed credential lookup is not proof that no connection
              // exists, so never replace it with an environment-only status.
              return withConnectToken({
                ...requestStatus,
                configured: false,
                privateKeyConfigured: false,
                publicKeyConfigured: false,
                userId: undefined,
                orgName: undefined,
                orgKind: undefined,
                subscription: undefined,
                subscriptionLevel: undefined,
                subscriptionName: undefined,
                isEnterprise: undefined,
                isFreeAccount: undefined,
                canDisconnect: false,
                keyLookupFailed: true,
              });
            }

            // Honor legacy disconnect flag for existing deployments.
            try {
              const disconnected = await getSetting("builder-disconnected");
              if (disconnected) {
                return withConnectToken({
                  ...requestStatus,
                  configured: false,
                  privateKeyConfigured: false,
                  publicKeyConfigured: false,
                  userId: undefined,
                  orgName: undefined,
                  orgKind: undefined,
                  subscription: undefined,
                  subscriptionLevel: undefined,
                  subscriptionName: undefined,
                  isEnterprise: undefined,
                  isFreeAccount: undefined,
                });
              }
            } catch {
              // DB not reachable
            }
            // No env, no per-user creds → not configured. Both authenticated
            // and unauthenticated callers see "not connected" so they can
            // run through the OAuth flow.
            return withConnectToken({
              ...requestStatus,
              configured: false,
              privateKeyConfigured: false,
              publicKeyConfigured: false,
              userId: undefined,
              orgName: undefined,
              orgKind: undefined,
              subscription: undefined,
              subscriptionLevel: undefined,
              subscriptionName: undefined,
              isEnterprise: undefined,
              isFreeAccount: undefined,
            });
          },
        );
      });
      mountBuilderStatusRouteAliases(
        (path, handler) => getH3App(nitroApp).use(path, handler),
        P,
        builderStatusHandler,
      );

      // How long a pending-connect row is valid. Must be long enough for
      // the user to complete the Builder OAuth flow, but short enough
      // that a stale row from an abandoned attempt doesn't accept a new
      // callback minutes later.
      const BUILDER_CONNECT_PENDING_TTL_MS = 10 * 60 * 1000; // 10 min

      // Lightweight 302 to Builder's authorization endpoint. Lets clients do
      // `window.open('/_agent-native/builder/connect', '_blank')` synchronously
      // inside a click handler, avoiding the popup-blocker downgrade that
      // happens when an await sits before window.open.
      //
      // CSRF protection here is layered because session cookies are
      // SameSite=None;Secure (so the editor iframe can ride along) — that
      // means a session cookie alone does NOT prevent cross-origin
      // window.open from initiating a connect flow on the victim's behalf:
      //   1. Signed connect token from /builder/status — proves the opener
      //      could read same-origin JSON, which cross-site attackers cannot.
      //      This covers local/embedded browsers that conservatively label a
      //      legitimate popup navigation as same-site/cross-site.
      //   2. Sec-Fetch-Site header fallback — modern browsers stamp every
      //      request with the navigation context. We allow `same-origin` or
      //      `none` (typed/bookmark/extension); cross-site / same-site without
      //      a valid connect token are rejected.
      //   3. Pending row keyed by signed OAuth state plus a host-only cookie —
      //      Builder can omit the callback query, but it cannot read or forge
      //      the cookie. The callback still requires the matching session,
      //      pending row, and a successful PKCE exchange before persistence.
      getH3App(nitroApp).use(
        `${P}/builder/connect`,
        defineEventHandler(async (event) => {
          const requestUrl = getFrameworkRouteRequestUrl(event);
          const connectAttemptId = requestUrl.searchParams.get(
            BUILDER_CONNECT_ATTEMPT_PARAM,
          );
          const ownerContext = await resolveBuilderOwnerContext(
            event,
            "connect",
          );
          const ownerEmail = ownerContext.email;
          if (!ownerEmail) {
            setResponseStatus(event, 401);
            return { error: "Authentication required" };
          }
          if (
            ownerContext.anonymous ||
            isAnonymousWaitlistSessionEmail(ownerEmail)
          ) {
            setResponseStatus(event, 401);
            setResponseHeader(
              event,
              "Content-Type",
              "text/html; charset=utf-8",
            );
            return createBuilderBrowserCallbackErrorPage(
              "Sign in to use Builder.io.",
              {
                title: "Sign in required",
                body: "Builder OAuth is tied to a signed-in account. Sign in, then start Builder.io setup again.",
                parentOrigin: getBuilderBrowserOriginForEvent(event),
                ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
              },
            );
          }
          const privilegedRefusal = privilegedRequestRefusal(event, ownerEmail);
          if (privilegedRefusal) {
            setResponseHeader(
              event,
              "Content-Type",
              "text/html; charset=utf-8",
            );
            return createBuilderBrowserCallbackErrorPage(
              "Sign in to use Builder.io.",
              {
                title: "Sign in required",
                body: privilegedRefusal.error,
                parentOrigin: getBuilderBrowserOriginForEvent(event),
                ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
              },
            );
          }

          const connectToken = requestUrl.searchParams.get(
            BUILDER_CONNECT_PARAM,
          );
          const connectTokenOwner =
            verifyBuilderConnectTokenAndGetOwner(connectToken);
          const connectTracking = getBuilderConnectTrackingParams(
            requestUrl.searchParams,
          );
          // The token must both be well-formed AND minted for the current
          // session owner. Without the owner check, an attacker holding any
          // valid signed token could trick a victim into hitting this route
          // with that token to bypass the cross-origin gate.
          const hasValidConnectToken =
            Boolean(connectTokenOwner) && connectTokenOwner === ownerEmail;

          // Same-origin gate. Sec-Fetch-Site remains the fast path; the signed
          // connect token is the compatibility path for legitimate embedded or
          // local desktop popups stamped as same-site/cross-site by the browser.
          if (!isSameOriginConnect(event) && !hasValidConnectToken) {
            const crossOriginMessage = connectToken
              ? "This Builder.io setup link is expired or belongs to a different deployment. Close this popup and start Builder.io setup again from the app."
              : "Builder.io setup opened without a fresh signed link. Close this popup and start setup again from the app.";
            await trackBuilderLifecycle(
              event,
              "builder connect failed",
              ownerEmail,
              {
                ...builderConnectTrackingProperties(connectTracking),
                reason: "cross_origin",
                stage: "connect",
                has_connect_token: Boolean(connectToken),
                has_valid_connect_token: false,
                connect_token_owner_matches_context: false,
                sec_fetch_site: getHeader(event, "sec-fetch-site") ?? null,
              },
            );
            await putSetting(
              getBuilderConnectErrorKey(ownerEmail, connectAttemptId),
              {
                message: crossOriginMessage,
                at: Date.now(),
                ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
              },
            ).catch(() => {});
            console.warn("[builder-connect] rejected cross-origin connect", {
              hasConnectToken: Boolean(connectToken),
              secFetchSite: getHeader(event, "sec-fetch-site") ?? null,
              origin: getHeader(event, "origin") ?? null,
              referer: getHeader(event, "referer") ?? null,
            });
            setResponseStatus(event, 403);
            setResponseHeader(
              event,
              "Content-Type",
              "text/html; charset=utf-8",
            );
            return createBuilderBrowserCallbackErrorPage(crossOriginMessage, {
              title: "Couldn't start Builder.io setup",
              body: "The Builder.io setup popup did not include a valid signed link for this app.",
              closeHint:
                "Close this popup, refresh the app, and start Builder.io setup again.",
              parentOrigin: getBuilderBrowserOriginForEvent(event),
              ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
            });
          }

          const denyConnect = async (
            status: number,
            message: string,
            reason: string,
            title = "Not allowed to use Builder.io for this organization",
          ) => {
            await putSetting(
              getBuilderConnectErrorKey(ownerEmail, connectAttemptId),
              {
                message,
                at: Date.now(),
                ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
              },
            ).catch(() => {});
            await trackBuilderLifecycle(
              event,
              "builder connect failed",
              ownerEmail,
              {
                ...builderConnectTrackingProperties(connectTracking),
                reason,
                stage: "connect",
              },
            );
            setResponseStatus(event, status);
            setResponseHeader(
              event,
              "Content-Type",
              "text/html; charset=utf-8",
            );
            return createBuilderBrowserCallbackErrorPage(message, {
              title,
              body: message,
              parentOrigin: getBuilderBrowserOriginForEvent(event),
              ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
            });
          };

          const shouldProvisionAgentNativeAccount =
            requestUrl.searchParams.get(BUILDER_CONNECT_MODE_PARAM) ===
            BUILDER_AGENT_NATIVE_PROVISION_MODE;

          // A named connection is authorized before anything is written,
          // including account activation.
          const requestedConnectionScope = parseBuilderConnectionScope(
            requestUrl.searchParams.get(BUILDER_CONNECTION_SCOPE_PARAM),
          );
          if (requestedConnectionScope === "invalid") {
            return denyConnect(
              400,
              "Unknown Builder.io connection. Close this popup and try again.",
              "invalid_connection_scope",
            );
          }
          const scopeAuthorization = await authorizeBuilderConnectScope(
            event,
            ownerEmail,
            requestedConnectionScope,
          );
          const anStudioLinkPending =
            !requestedConnectionScope &&
            Boolean(await getSetting(anStudioLinkPendingKey(ownerEmail)));
          const scopeDenied =
            "deny" in scopeAuthorization ? scopeAuthorization.deny : null;
          if (scopeDenied && !anStudioLinkPending) {
            return denyConnect(403, scopeDenied.message, scopeDenied.reason);
          }
          const scopedConnectAuthorization =
            "member" in scopeAuthorization ? scopeAuthorization.member : null;
          // Account creation always uses POST /builder/provision so it never
          // depends on a popup or a browser's popup policy.
          if (shouldProvisionAgentNativeAccount) {
            return denyConnect(
              400,
              "Use Builder.io setup in the app to create or activate an account.",
              "popup_provision_not_supported",
              "Use Builder.io setup in the app",
            );
          }

          // Clear any prior failure row from a previous attempt — otherwise
          // useBuilderStatus polling sees the stale error and aborts the
          // new attempt before it can complete.
          try {
            await Promise.all(
              getBuilderConnectErrorCleanupKeys(
                ownerEmail,
                connectAttemptId,
              ).map((key) => deleteSetting(key)),
            );
          } catch {
            // No prior error row — fine
          }

          const state = createBuilderConnectState();
          const callbackUrl = resolveBuilderConnectCallbackUrl(event, state);
          if (
            !callbackUrl ||
            !isBuilderConnectCallbackUrlAllowed(callbackUrl, event)
          ) {
            const msg =
              "This deployment cannot start Builder OAuth from the current origin.";
            setResponseStatus(event, 400);
            setResponseHeader(
              event,
              "Content-Type",
              "text/html; charset=utf-8",
            );
            return createBuilderBrowserCallbackErrorPage(msg, {
              title: "Builder connection is unavailable here",
              body: "Open this app on its public HTTPS URL, then try again.",
              parentOrigin: getBuilderBrowserOriginForEvent(event),
              ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
            });
          }
          const {
            orgId: connectOrgId,
            role: connectRole,
            deny: orgConnectDenied,
          } = scopedConnectAuthorization ??
          (await resolveBuilderOrgMutation(event, {
            allowMemberInitiation: true,
          }));
          if (orgConnectDenied) {
            return denyConnect(
              403,
              orgConnectDenied,
              "org_authorization_required",
            );
          }
          const anStudioLink =
            anStudioLinkPending &&
            (await isAnStudioFlagEnabled({
              userEmail: ownerEmail,
              orgId: connectOrgId,
            }));
          if (scopeDenied && !anStudioLink) {
            return denyConnect(403, scopeDenied.message, scopeDenied.reason);
          }
          // The standard OAuth client discovers Builder's protected-resource
          // metadata, dynamically registers, and creates its S256 verifier.
          // Persist that opaque protocol state encrypted and consume it once.
          let oauthFlow: BuilderOAuthPendingFlow;
          let authorizationUrl: string;
          try {
            const started = await startBuilderOAuthAuthorization({
              ownerEmail,
              redirectUri: callbackUrl,
              state,
            });
            oauthFlow = started.pending;
            authorizationUrl = withBuilderConnectTrackingParams(
              started.authorizationUrl,
              connectTracking,
            );
            await putSetting(`builder-connect-pending:${state}`, {
              ownerEmail,
              orgId: connectOrgId,
              role: connectRole,
              ...(requestedConnectionScope
                ? { connectionScope: requestedConnectionScope }
                : {}),
              encryptedOAuthFlow: encryptSecretValue(JSON.stringify(oauthFlow)),
              redirectUri: callbackUrl,
              expiresAt: Date.now() + BUILDER_CONNECT_PENDING_TTL_MS,
              tracking: connectTracking,
              ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
              ...(anStudioLink ? { purpose: "an-studio-link" } : {}),
            });
            await purgeExpiredBuilderConnectPendingStates().catch(() => 0); // coercion-ok: connect already persisted the new pending row; purge of abandoned rows must not fail OAuth start
            setCookie(
              event,
              BUILDER_CONNECT_STATE_COOKIE,
              appendBuilderConnectStateCookie(
                getCookie(event, BUILDER_CONNECT_STATE_COOKIE),
                state,
              ),
              {
                httpOnly: true,
                secure: callbackUrl.startsWith("https://"),
                sameSite: "lax",
                path: "/",
                maxAge: Math.ceil(BUILDER_CONNECT_PENDING_TTL_MS / 1_000),
              },
            );
          } catch (err) {
            await trackBuilderLifecycle(
              event,
              "builder connect failed",
              ownerEmail,
              {
                ...builderConnectTrackingProperties(connectTracking),
                reason: "pending_storage_unavailable",
                stage: "connect",
              },
            );
            const msg =
              "Could not start Builder.io setup — storage unavailable. Try again.";
            console.error(
              "[builder] Could not store pending-connect state:",
              (err as Error)?.message ?? err,
            );
            // Best-effort: also write the error row so the parent's
            // /builder/status poll picks it up if BroadcastChannel doesn't.
            await putSetting(
              getBuilderConnectErrorKey(ownerEmail, connectAttemptId),
              {
                message: msg,
                at: Date.now(),
                ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
              },
            ).catch(() => {});
            setResponseStatus(event, 503);
            setResponseHeader(
              event,
              "Content-Type",
              "text/html; charset=utf-8",
            );
            return createBuilderBrowserCallbackErrorPage(msg, {
              parentOrigin: getBuilderBrowserOriginForEvent(event),
              ...(connectAttemptId ? { attemptId: connectAttemptId } : {}),
            });
          }
          await trackBuilderLifecycle(
            event,
            "builder connect started",
            ownerEmail,
            {
              ...builderConnectTrackingProperties(connectTracking),
              stage: "connect",
              connect_token_owner_matches_context:
                !connectTokenOwner || connectTokenOwner === ownerEmail,
            },
          );
          return redirectToBuilderAuthorization(event, authorizationUrl);
        }),
      );

      getH3App(nitroApp).use(
        BUILDER_SIGNUP_EXPERIMENT_PATH,
        builderSignupExperiment.handler,
      );
      resolveBuilderSignupReady();

      getH3App(nitroApp).use(
        `${P}/builder/provision`,
        privilegedRouteHandler(
          createBuilderProvisionHandler((event) =>
            resolveBuilderOwnerContext(event),
          ),
        ),
      );

      // Desktop Code Agents speak Anthropic Messages locally, but Builder
      // Gateway credentials live on the server. This same-origin route keeps
      // their signed-in session as the only client-side credential.
      getH3App(nitroApp).use(
        `${P}/builder/desktop/messages`,
        createBuilderDesktopMessagesHandler(),
      );

      getH3App(nitroApp).use(
        `${P}/builder/run`,
        defineEventHandler(async (event: H3Event) => {
          if (getMethod(event) !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          await assertBodySize(event, 64 * 1024);
          const body = await readBody(event).catch(() => ({}) as any);
          const prompt = typeof body?.prompt === "string" ? body.prompt : "";
          if (!prompt.trim()) {
            setResponseStatus(event, 400);
            return { error: "prompt is required" };
          }
          let context: string | undefined;
          try {
            context = normalizeBuilderAgentContext(body?.context);
          } catch (error) {
            setResponseStatus(event, 400);
            return {
              error: error instanceof Error ? error.message : "Invalid context",
            };
          }
          const session = await getSession(event);
          if (!session?.email) {
            setResponseStatus(event, 401);
            return { error: "Authentication required" };
          }
          const userEmail = session.email;

          let orgId: string | null = null;
          try {
            const orgCtx = await getOrgContext(event);
            orgId = orgCtx.orgId ?? null;
          } catch (error) {
            if (!isMissingOrganizationTableError(error)) throw error;
          }

          // Wrap in runWithRequestContext so resolveBuilderCredential() inside
          // runBuilderAgent() resolves per-user app_secrets rather than falling
          // through to process.env — the same pattern the /builder/status endpoint
          // uses. Without this, per-user Builder keys stored in app_secrets are
          // invisible to the run path and the call throws "Builder keys are not
          // configured" even though the status endpoint correctly reports configured=true.
          // The tab id lets a host's branch-project provider find the view
          // this click came from (its navigation state is tab-scoped).
          const browserTabId = readBrowserTabIdHeader(event);
          return runWithRequestContext(
            {
              userEmail,
              ...(orgId ? { orgId } : {}),
              ...(browserTabId ? { run: { browserTabId } } : {}),
            },
            async () => {
              const projectId = await resolveBuilderHandoffProjectId();
              if (!projectId) {
                setResponseStatus(event, 403);
                return {
                  error:
                    "Builder branch creation is not available for this organization yet.",
                };
              }

              // Server-controlled projectId — don't let clients target arbitrary
              // Builder projects with our private key. When this feature graduates
              // past the hardcoded preview, the projectId will come from
              // workspace/org config, still resolved server-side.
              try {
                const result = await runBuilderAgent({
                  prompt,
                  context,
                  projectId,
                  branchName:
                    typeof body?.branchName === "string"
                      ? body.branchName
                      : undefined,
                });
                return result;
              } catch (e) {
                setResponseStatus(event, 500);
                return {
                  error: e instanceof Error ? e.message : "Builder run failed",
                };
              }
            },
          );
        }),
      );

      // Branch-creation waitlist signup. Used by ConnectBuilderCard when the
      // current request has no Builder branch project configured. Hosted
      // Agent-Native deployments submit into the Builder-org Forms waitlist;
      // local/self-hosted deployments keep the analytics signal without
      // sending private workspace data to Agent-Native.
      getH3App(nitroApp).use(
        `${P}/builder/branch-waitlist`,
        defineEventHandler(async (event: H3Event) => {
          if (getMethod(event) !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          const session = await getSession(event);
          const body = ((await readBody(event).catch(() => ({}))) ??
            {}) as BuilderWaitlistBody;
          const waitlistEmail = resolveWaitlistEmail(
            session?.email,
            body.email,
          );
          if (!waitlistEmail) {
            setResponseStatus(event, 400);
            return { error: "Valid email required" };
          }
          const waitlistRateLimit = checkBuilderWaitlistRateLimit(
            event,
            waitlistEmail,
          );
          if (!waitlistRateLimit.ok) {
            setResponseStatus(event, 429);
            setResponseHeader(
              event,
              "Retry-After",
              String(waitlistRateLimit.retryAfterSeconds),
            );
            return {
              error:
                "Too many waitlist requests. Please try again in a minute.",
            };
          }
          const waitlistPayload = buildBuilderWaitlistFormPayload(
            event,
            waitlistEmail,
            body,
          );
          const waitlistSource = waitlistPayload.data.source;
          const waitlistTemplate = waitlistPayload.data.template;
          const waitlistUseCase = waitlistPayload.data.useCase;
          let formSubmission: { submitted: boolean; formId?: string };
          try {
            formSubmission = await submitBuilderWaitlistForm(
              event,
              waitlistEmail,
              body,
            );
          } catch (err) {
            await trackBuilderLifecycle(
              event,
              "builder branch waitlist form failed",
              waitlistEmail,
              {
                reason:
                  err instanceof Error ? err.message : "unknown_waitlist_error",
                source: waitlistSource,
                stage: "waitlist",
                template: waitlistTemplate ?? null,
                useCase: waitlistUseCase,
              },
            );
            setResponseStatus(event, BUILDER_UPSTREAM_FAILURE_STATUS);
            return {
              error:
                "Couldn't join the waitlist. Please try again in a moment.",
            };
          }
          await trackBuilderLifecycle(
            event,
            "builder branch waitlist joined",
            waitlistEmail,
            {
              formId: formSubmission.formId ?? null,
              formSubmitted: formSubmission.submitted,
              source: waitlistSource,
              stage: "waitlist",
              template: waitlistTemplate ?? null,
              useCase: waitlistUseCase,
            },
          );
          return { ok: true, formSubmitted: formSubmission.submitted };
        }),
      );

      getH3App(nitroApp).use(
        `${P}/builder/relay`,
        defineEventHandler(async (event: H3Event) => {
          if (getMethod(event) !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          const rawBody = await readBuilderRelayRequestBody(event);
          const result = await consumeBuilderRelayRequest(
            {
              rawBody,
              timestamp: getHeader(event, BUILDER_RELAY_TIMESTAMP_HEADER),
              flowId: getHeader(event, BUILDER_RELAY_FLOW_HEADER),
              signature: getHeader(event, BUILDER_RELAY_SIGNATURE_HEADER),
              requestOrigin: getBuilderBrowserOriginForEvent(event),
              requestBasePath: getAppBasePath(),
            },
            {
              getPending: getSetting,
              deletePending: deleteSetting,
              writeCredentials: async (ownerEmail, credentials, scope) => {
                const { writeBuilderCredentials } =
                  await import("./credential-provider.js");
                const written = await writeBuilderCredentials(
                  ownerEmail,
                  credentials,
                  scope,
                );
                await Promise.all([
                  deleteSetting("builder-disconnected").catch(() => false),
                  deleteSetting(getBuilderConnectErrorKey(ownerEmail)).catch(
                    () => false,
                  ),
                ]);
                await recordBuilderConnectionAudit({
                  connected: true,
                  ownerEmail,
                  orgId: scope.orgId,
                  scope: written.scope,
                  attribution: routeAuditAttribution(event),
                });
              },
            },
          ).catch(() => ({
            ok: false as const,
            status: 500,
            error: "Builder relay credential persistence failed",
          }));
          if (!result.ok) {
            setResponseStatus(event, result.status);
            return { error: result.error };
          }
          return { ok: true };
        }),
      );

      getH3App(nitroApp).use(
        `${P}/builder/callback`,
        defineEventHandler(async (event: H3Event) => {
          if (getMethod(event) !== "GET") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          // Builder's provider contract puts credentials on this first-hop
          // URL. Keep the response out of caches and suppress referrer
          // propagation even though the second hop carries secrets only in
          // its authenticated POST body.
          setResponseHeader(event, "Cache-Control", "no-store");
          setResponseHeader(event, "Pragma", "no-cache");
          setResponseHeader(event, "Referrer-Policy", "no-referrer");

          const requestUrl = getFrameworkRouteRequestUrl(event);
          const requestConnectAttemptId = requestUrl.searchParams.get(
            BUILDER_CONNECT_ATTEMPT_PARAM,
          );
          const relayStateRaw = requestUrl.searchParams.get(
            BUILDER_RELAY_STATE_PARAM,
          );
          if (relayStateRaw) {
            let relayPayload: BuilderPreviewRelayState | null = null;
            try {
              relayPayload =
                verifyBuilderPreviewRelayStateForCallback(relayStateRaw);
            } catch {
              // A preview relay must fail closed when its dedicated shared
              // secret is absent on the corporate callback deployment.
            }
            if (!relayPayload) {
              setResponseStatus(event, 403);
              setResponseHeader(
                event,
                "Content-Type",
                "text/html; charset=utf-8",
              );
              return createBuilderBrowserCallbackErrorPage(
                "Builder preview relay state is invalid or expired.",
                requestConnectAttemptId
                  ? { attemptId: requestConnectAttemptId }
                  : undefined,
              );
            }

            const relayOpenerOrigin =
              requestUrl.searchParams.get(BUILDER_OPENER_PARAM);
            const relayParentOrigin = resolveBuilderPreviewRelayParentOrigin({
              openerOrigin: relayOpenerOrigin,
              targetOrigin: relayPayload.targetOrigin,
            });

            const privateKey = requestUrl.searchParams.get("p-key");
            const publicKey = requestUrl.searchParams.get("api-key");
            if (!privateKey || !publicKey) {
              setResponseStatus(event, 400);
              setResponseHeader(
                event,
                "Content-Type",
                "text/html; charset=utf-8",
              );
              return createBuilderBrowserCallbackErrorPage(
                "Builder didn't return credentials. Start Builder.io setup again from Settings.",
                {
                  parentOrigin: relayParentOrigin,
                  ...(requestConnectAttemptId
                    ? { attemptId: requestConnectAttemptId }
                    : {}),
                },
              );
            }

            const credentials: BuilderRelayCredentials = {
              privateKey,
              publicKey,
              userId: requestUrl.searchParams.get("user-id"),
              orgName: requestUrl.searchParams.get("org-name"),
              orgKind: requestUrl.searchParams.get("kind"),
              subscription: requestUrl.searchParams.get("subscription"),
              subscriptionLevel:
                requestUrl.searchParams.get("subscription-level"),
              subscriptionName:
                requestUrl.searchParams.get("subscription-name"),
              isEnterprise: parseBuilderCallbackBoolean(
                requestUrl.searchParams.get("is-enterprise"),
              ),
              isFreeAccount: parseBuilderCallbackBoolean(
                requestUrl.searchParams.get("is-free-account"),
              ),
            };

            try {
              const relayRequest = createBuilderRelayRequest(
                relayStateRaw,
                credentials,
              );
              const response = await ssrfSafeFetch(
                relayRequest.url,
                {
                  method: "POST",
                  headers: relayRequest.headers,
                  body: relayRequest.body,
                },
                { maxRedirects: 0, httpsOnly: true },
              );
              if (!response.ok) {
                throw new Error(
                  `Preview relay rejected the callback (${response.status}).`,
                );
              }
            } catch (err) {
              const message =
                err instanceof Error
                  ? err.message
                  : "Builder preview relay failed.";
              // Never log the first-hop URL or relay body: both contain
              // credentials. The popup gets a bounded, credential-free error.
              return sendBuilderPopupErrorPage(
                event,
                BUILDER_UPSTREAM_FAILURE_STATUS,
                message,
                {
                  parentOrigin: relayParentOrigin,
                  ...(requestConnectAttemptId
                    ? { attemptId: requestConnectAttemptId }
                    : {}),
                },
              );
            }

            setResponseHeader(
              event,
              "Content-Type",
              "text/html; charset=utf-8",
            );
            return createBuilderBrowserCallbackPage(
              `${relayParentOrigin}${relayPayload.basePath || "/"}`,
              {
                parentOrigin: relayParentOrigin,
                ...(requestConnectAttemptId
                  ? { attemptId: requestConnectAttemptId }
                  : {}),
              },
            );
          }

          // Builder sometimes drops the top-level OAuth state. Recover it
          // from the host-only cookie set by /builder/connect; the pending row
          // and authenticated session still bind it to this account.
          const queryState = requestUrl.searchParams.get("state");
          const rawStateCookie = getCookie(event, BUILDER_CONNECT_STATE_COOKIE);
          const cookieStates = parseBuilderConnectStateCookie(rawStateCookie);
          // A consumed, expired, or already-failed state must not make a
          // recoverable callback look ambiguous. A null selection means the
          // pending store could not be read, so keep the cookie as-is and let
          // the resolver fail closed on it.
          const liveStates = cookieStates?.length
            ? await selectLiveBuilderConnectStates(cookieStates)
            : cookieStates;
          const { state, resetStateCookie } =
            resolveBuilderConnectCallbackState(
              queryState,
              liveStates ? liveStates.join(",") : rawStateCookie,
            );
          let parentOrigin = getBuilderBrowserOriginForEvent(event);
          let callbackOriginOverride: string | undefined;
          let callbackAttemptId = requestConnectAttemptId;
          // A finished attempt — succeeded or failed — must not leave its
          // state in the cookie, or the next restart resolves against two
          // states and fails for a reason the user cannot clear.
          const dropConnectStateCookie = (finishedState: string) => {
            const cookie = getCookie(event, BUILDER_CONNECT_STATE_COOKIE);
            if (!cookie) return;
            const remaining = removeBuilderConnectStateCookie(
              cookie,
              finishedState,
            );
            // Rewriting a cookie this attempt does not own would resurrect
            // states a concurrent callback just finished with.
            if (remaining === cookie) return;
            if (!remaining) {
              deleteCookie(event, BUILDER_CONNECT_STATE_COOKIE, { path: "/" });
              return;
            }
            setCookie(event, BUILDER_CONNECT_STATE_COOKIE, remaining, {
              httpOnly: true,
              secure: (
                resolveBuilderConnectCallbackUrl(
                  event,
                  finishedState,
                  callbackOriginOverride,
                ) ?? parentOrigin
              ).startsWith("https://"),
              sameSite: "lax",
              path: "/",
              maxAge: Math.ceil(BUILDER_CONNECT_PENDING_TTL_MS / 1_000),
            });
          };
          const fail = async (
            status: number,
            message: string,
            ownerEmail?: string,
            reason?: string,
            tracking: BuilderConnectTrackingParams = {},
          ) => {
            if (state) dropConnectStateCookie(state);
            if (ownerEmail) {
              await putSetting(
                getBuilderConnectErrorKey(ownerEmail, callbackAttemptId),
                {
                  message,
                  at: Date.now(),
                  ...(callbackAttemptId
                    ? { attemptId: callbackAttemptId }
                    : {}),
                },
              ).catch(() => {});
              await trackBuilderLifecycle(
                event,
                "builder connect failed",
                ownerEmail,
                {
                  ...builderConnectTrackingProperties(tracking),
                  reason: reason ?? "callback_failed",
                  stage: "callback",
                },
              );
            }
            return sendBuilderPopupErrorPage(event, status, message, {
              parentOrigin,
              ...(callbackAttemptId ? { attemptId: callbackAttemptId } : {}),
            });
          };

          if (!state || !isSignedBuilderConnectState(state)) {
            // This route is a SameSite=Lax GET, so a prefetch, a history
            // revisit, or a cross-site link reaches it without a payload.
            // Only a request carrying a real OAuth result may discard the
            // recovery states of flows still running in other tabs.
            const carriesOAuthResult =
              requestUrl.searchParams.has("code") ||
              requestUrl.searchParams.has("error");
            if (resetStateCookie && carriesOAuthResult) {
              deleteCookie(event, BUILDER_CONNECT_STATE_COOKIE, { path: "/" });
            }
            return fail(
              403,
              "No active Builder.io setup was found. Start it again from Settings.",
            );
          }

          const pending = await readBuilderConnectPendingState(state);
          if (!pending) {
            return fail(
              403,
              "No active Builder.io setup was found. Start it again from Settings.",
            );
          }

          callbackAttemptId =
            typeof pending.attemptId === "string"
              ? pending.attemptId
              : callbackAttemptId;

          const ownerEmail =
            typeof pending.ownerEmail === "string" ? pending.ownerEmail : null;
          const tracking =
            pending.tracking && typeof pending.tracking === "object"
              ? (pending.tracking as BuilderConnectTrackingParams)
              : {};
          const session = await getSession(event);
          const expiresAt =
            typeof pending.expiresAt === "number" ? pending.expiresAt : 0;
          const encryptedOAuthFlow =
            typeof pending.encryptedOAuthFlow === "string"
              ? pending.encryptedOAuthFlow
              : null;
          const redirectUri =
            typeof pending.redirectUri === "string"
              ? pending.redirectUri
              : null;
          const storedCallbackOrigin = redirectUri
            ? getBuilderConnectCallbackOriginFromUrl(redirectUri)
            : null;
          if (storedCallbackOrigin) {
            callbackOriginOverride = storedCallbackOrigin;
            parentOrigin = storedCallbackOrigin;
          }
          const expectedRedirectUri = resolveBuilderConnectCallbackUrl(
            event,
            state,
            callbackOriginOverride,
          );

          if (
            !ownerEmail ||
            !isBuilderConnectCallbackOwner(ownerEmail, session?.email) ||
            Date.now() >= expiresAt ||
            !encryptedOAuthFlow ||
            !redirectUri ||
            !expectedRedirectUri ||
            redirectUri !== expectedRedirectUri ||
            !isBuilderConnectCallbackUrlAllowed(
              redirectUri,
              event,
              callbackOriginOverride,
            )
          ) {
            if (Date.now() >= expiresAt) {
              await deleteSetting(`builder-connect-pending:${state}`).catch(
                () => false,
              ); // coercion-ok: expired pending cleanup is best-effort; callback already failed verification
            }
            return fail(
              403,
              "Builder.io setup could not be verified. Start the setup again.",
              ownerEmail ?? undefined,
              "callback_verification_failed",
              tracking,
            );
          }

          const denied = requestUrl.searchParams.get("error");
          const code = requestUrl.searchParams.get("code");
          const iss = requestUrl.searchParams.get("iss") ?? undefined;
          if (denied || !code) {
            return fail(
              400,
              denied
                ? "Builder connection was cancelled."
                : "Builder did not return an authorization code.",
              ownerEmail,
              denied ? "authorization_denied" : "missing_code",
              tracking,
            );
          }

          let credentials: Awaited<
            ReturnType<typeof exchangeBuilderOAuthAuthorization>
          >;
          try {
            const oauthFlow = JSON.parse(
              decryptSecretValue(encryptedOAuthFlow),
            ) as BuilderOAuthPendingFlow;
            credentials = await exchangeBuilderOAuthAuthorization({
              ownerEmail,
              code,
              iss,
              pending: oauthFlow,
            });
          } catch {
            return fail(
              BUILDER_UPSTREAM_FAILURE_STATUS,
              "Builder could not exchange the authorization code. Start Builder.io setup again.",
              ownerEmail,
              "code_exchange_failed",
              tracking,
            );
          }

          const requestedConnectionScope = parseBuilderConnectionScope(
            pending.connectionScope,
          );
          if (requestedConnectionScope === "invalid") {
            return fail(
              403,
              "Builder.io setup could not be verified. Start the setup again.",
              ownerEmail,
              "callback_verification_failed",
              tracking,
            );
          }
          const pendingOrgId =
            typeof pending.orgId === "string" ? pending.orgId : null;
          if (
            pending.purpose === "an-studio-link" &&
            (await isAnStudioFlagEnabled({
              userEmail: ownerEmail,
              orgId: pendingOrgId,
            }))
          ) {
            if (!(await consumeBuilderConnectPendingState(state))) {
              return fail(
                403,
                "No active Builder.io setup was found. Start it again from Settings.",
                ownerEmail,
                "callback_verification_failed",
                tracking,
              );
            }
            dropConnectStateCookie(state);
            try {
              await linkAnStudioKey(
                { email: ownerEmail, orgId: pendingOrgId },
                credentials.tokens.access_token,
              );
            } catch (error) {
              if (!(error instanceof AnStudioAccountError)) throw error;
              return fail(
                error.code === "setup_failed"
                  ? BUILDER_UPSTREAM_FAILURE_STATUS
                  : 403,
                error.message,
                ownerEmail,
                `an_studio_${error.code}`,
                tracking,
              );
            }
            await deleteSetting(anStudioLinkPendingKey(ownerEmail));
            await Promise.all(
              getBuilderConnectErrorCleanupKeys(
                ownerEmail,
                callbackAttemptId,
              ).map((key) => deleteSetting(key)),
            );
            if (callbackAttemptId) {
              await putSetting(
                getAnStudioLinkedKey(ownerEmail, callbackAttemptId),
                { at: Date.now() },
              );
            }
            await trackBuilderLifecycle(
              event,
              "builder connect succeeded",
              ownerEmail,
              {
                ...builderConnectTrackingProperties(tracking),
                stage: "callback",
                purpose: "an-studio-link",
              },
            );
            setResponseHeader(
              event,
              "Content-Type",
              "text/html; charset=utf-8",
            );
            return createBuilderBrowserCallbackPage(
              `${parentOrigin}${getAppBasePath() || "/"}`,
              {
                parentOrigin,
                ...(callbackAttemptId ? { attemptId: callbackAttemptId } : {}),
              },
            );
          }
          // Authority is read again after the external OAuth round trip, in
          // the organization the flow started in (see resolveBuilderCallbackWrite).
          const currentRole = pendingOrgId
            ? await readOrgMemberRole(pendingOrgId, ownerEmail)
            : null;
          const landsPersonally =
            requestedConnectionScope !== "org" &&
            !(pendingOrgId && isBuilderOrgManagerRole(currentRole));
          const callbackWrite = resolveBuilderCallbackWrite({
            requestedScope: requestedConnectionScope,
            pendingOrgId,
            currentRole,
            personalAllowed: landsPersonally
              ? await isPersonalBuilderGrantAllowed({
                  ownerEmail,
                  orgId: pendingOrgId,
                })
              : true,
          });
          if ("deny" in callbackWrite) {
            return fail(
              403,
              callbackWrite.deny,
              ownerEmail,
              "org_authorization_required",
              tracking,
            );
          }
          // PKCE proves the callback belongs to this flow before its pending
          // row is consumed. Persist first so a transient credential-store
          // failure does not strand an otherwise valid pending flow.
          let credentialScope: BuilderOAuthScope = "user";
          try {
            credentialScope = await saveBuilderOAuthCredentials({
              ownerEmail,
              orgId: pendingOrgId ?? undefined,
              role: callbackWrite.role,
              scope: callbackWrite.scope,
              credentials,
            });
          } catch {
            return fail(
              500,
              "Builder credentials could not be saved. Start Builder.io setup again.",
              ownerEmail,
              "credential_write_failed",
              tracking,
            );
          }

          const consumed = await consumeBuilderConnectPendingState(state);
          if (!consumed) {
            return fail(
              403,
              "No active Builder.io setup was found. Start it again from Settings.",
              ownerEmail,
              "callback_verification_failed",
              tracking,
            );
          }

          dropConnectStateCookie(state);

          try {
            await Promise.all([
              deleteSetting("builder-disconnected").catch(() => false), // coercion-ok: best-effort cleanup after successful OAuth save
              ...getBuilderConnectErrorCleanupKeys(
                ownerEmail,
                callbackAttemptId,
              ).map((key) =>
                deleteSetting(key).catch(
                  () => false, // coercion-ok: best-effort cleanup after successful OAuth save
                ),
              ),
            ]);
          } catch {
            return fail(
              500,
              "Builder credentials could not be saved. Start Builder.io setup again.",
              ownerEmail,
              "credential_write_failed",
              tracking,
            );
          }

          await trackBuilderLifecycle(
            event,
            "builder connect succeeded",
            ownerEmail,
            {
              ...builderConnectTrackingProperties(tracking),
              stage: "callback",
              credential_scope: credentialScope,
            },
          );
          track(
            "llm_credential_changed",
            {
              change_type: "connected",
              provider: "builder",
              scope: credentialScope,
              credential_kind: "builder",
            },
            { userId: ownerEmail },
          );
          await recordBuilderConnectionAudit({
            connected: true,
            ownerEmail,
            orgId: typeof pending.orgId === "string" ? pending.orgId : null,
            scope: credentialScope,
            attribution: routeAuditAttribution(event),
          });
          setResponseHeader(event, "Content-Type", "text/html; charset=utf-8");
          return createBuilderBrowserCallbackPage(
            `${parentOrigin}${getAppBasePath() || "/"}`,
            {
              parentOrigin,
              ...(callbackAttemptId ? { attemptId: callbackAttemptId } : {}),
            },
          );
        }),
      );

      // POST /_agent-native/builder/disconnect — remove this user's OAuth
      // custody. Legacy BUILDER_* secrets are cleared only at their resolved
      // scope, so an admin disconnect cannot accidentally delete org-wide keys
      // for a user-scoped connection. Workspace and env-managed connections
      // are not disconnectable from this endpoint.
      getH3App(nitroApp).use(
        `${P}/builder/disconnect`,
        defineEventHandler(async (event: H3Event) => {
          if (getMethod(event) !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          const privilegedRefusal = await privilegedSessionRefusal(event);
          if (privilegedRefusal) return privilegedRefusal;
          if (!isSameOriginRequest(event)) {
            setResponseStatus(event, 403);
            return { error: "Cross-origin request rejected" };
          }
          const session = await getSession(event);
          if (!session?.email) {
            setResponseStatus(event, 401);
            return { error: "unauthorized" };
          }
          let disconnectBody: unknown;
          try {
            disconnectBody = await readBody(event);
          } catch {
            setResponseStatus(event, 400);
            return { error: "Invalid request body." };
          }
          const requestedConnectionScope = parseBuilderConnectionScope(
            (disconnectBody && typeof disconnectBody === "object"
              ? (disconnectBody as Record<string, unknown>)[
                  BUILDER_CONNECTION_SCOPE_PARAM
                ]
              : undefined) ??
              getFrameworkRouteRequestUrl(event).searchParams.get(
                BUILDER_CONNECTION_SCOPE_PARAM,
              ),
          );
          if (requestedConnectionScope === "invalid") {
            setResponseStatus(event, 400);
            return { error: "Unknown Builder.io connection." };
          }

          let orgId: string | null = null;
          let role: string | null = null;
          try {
            const orgCtx = await getOrgContext(event);
            orgId = orgCtx.orgId ?? null;
            role = orgCtx.role ?? null;
          } catch (error) {
            if (!isMissingOrganizationTableError(error)) throw error;
          }
          try {
            const {
              deleteBuilderCredentials,
              resolveBuilderCredentialsDetailed,
            } = await import("./credential-provider.js");
            if (requestedConnectionScope) {
              const result = await disconnectBuilderConnectionAtScope({
                email: session.email,
                orgId,
                role,
                scope: requestedConnectionScope,
                attribution: routeAuditAttribution(event),
              });
              if (result.status === 200) {
                await trackBuilderLifecycle(
                  event,
                  "builder disconnect succeeded",
                  session.email,
                  {
                    connection_scope: requestedConnectionScope,
                    oauth_present: result.body.remoteRevoked !== undefined,
                    remote_revoked: result.body.remoteRevoked,
                  },
                );
              }
              setResponseStatus(event, result.status);
              return result.body;
            }
            const oauthScope = await getBuilderOAuthStoredScope(
              session.email,
              orgId,
            );
            const hadOAuth = oauthScope !== null;
            // Revoking an org-scoped grant takes the connection offline for
            // every member, so require org owner/admin before doing so.
            if (oauthScope === "org") {
              const { deny } = await resolveBuilderOrgMutation(event);
              if (deny) {
                setResponseStatus(event, 403);
                return { error: deny };
              }
            }
            let legacyDeleteOptions:
              | { orgId?: string | null; role?: string | null }
              | undefined;
            if (!oauthScope) {
              const legacySource = (
                await resolveBuilderCredentialsDetailed({
                  userEmail: session.email,
                  orgId,
                })
              ).source;
              if (legacySource === "workspace") {
                setResponseStatus(event, 409);
                return {
                  error:
                    "This Builder connection is managed by the workspace and cannot be disconnected here.",
                };
              }
              if (legacySource === "env" || !legacySource) {
                setResponseStatus(event, 409);
                return {
                  error: "No disconnectable Builder connection was found.",
                };
              }
              if (legacySource === "org") {
                const { deny } = await resolveBuilderOrgMutation(event);
                if (deny) {
                  setResponseStatus(event, 403);
                  return { error: deny };
                }
                legacyDeleteOptions = { orgId, role };
              }
            }
            const oauthResult = oauthScope
              ? await deleteBuilderOAuthSession(
                  session.email,
                  oauthScope,
                  orgId,
                )
              : { localDeleted: false, remoteRevoked: false };
            await deleteBuilderCredentials(
              session.email,
              oauthScope ? undefined : legacyDeleteOptions,
            );
            await recordBuilderConnectionAudit({
              connected: false,
              ownerEmail: session.email,
              orgId,
              scope: builderDisconnectAuditScope(
                oauthScope,
                legacyDeleteOptions,
              ),
              attribution: routeAuditAttribution(event),
            });
            await trackBuilderLifecycle(
              event,
              "builder disconnect succeeded",
              session.email,
              {
                oauth_present: hadOAuth,
                remote_revoked: hadOAuth
                  ? oauthResult.remoteRevoked
                  : undefined,
              },
            );
            return {
              ok: true,
              remoteRevoked: hadOAuth ? oauthResult.remoteRevoked : undefined,
              warning:
                hadOAuth && !oauthResult.remoteRevoked
                  ? "Local Builder access was removed, but remote revocation could not be confirmed."
                  : undefined,
            };
          } catch (err) {
            if (
              typeof err === "object" &&
              err !== null &&
              "statusCode" in err &&
              err.statusCode === 503
            )
              throw err;
            await trackBuilderLifecycle(
              event,
              "builder disconnect failed",
              session.email,
              {
                reason: "credential_delete_failed",
              },
            );
            throw err;
          }
        }),
      );

      // Proxy to Builder's agents-run API for background code changes.
      getH3App(nitroApp).use(
        `${P}/builder/agents-run`,
        defineEventHandler(async (event: H3Event) => {
          if (getMethod(event) !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }

          const session = await getSession(event);
          if (!session?.email) {
            if (isSessionResolutionUnavailable(event))
              throw sessionResolutionUnavailableError();
            setResponseStatus(event, 401);
            return { error: "unauthorized" };
          }

          return runWithRequestContext(
            await resolveAgentRouteRequestContext(event, session.email),
            async () => {
              const { resolveBuilderCredentialsDetailed: resolveCreds } =
                await import("./credential-provider.js");
              const creds = await resolveCreds();
              assertCredentialStoreReadable(creds);
              if (!creds.privateKey || !creds.publicKey) {
                setResponseStatus(event, 400);
                return {
                  errorCode: "builder_agent_not_connected",
                  error: "Builder Cloud Agents are not connected.",
                };
              }
              const body = (await readBody(event)) as {
                userMessage?: string;
                branchName?: string;
                projectUrl?: string;
              };
              if (!body?.userMessage) {
                setResponseStatus(event, 400);
                return { error: "userMessage is required" };
              }
              const apiHost =
                process.env.BUILDER_API_HOST || "https://api.builder.io";
              try {
                const res = await fetch(
                  `${apiHost}/agents/run?apiKey=${encodeURIComponent(creds.publicKey)}`,
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      Authorization: `Bearer ${creds.privateKey}`,
                    },
                    body: JSON.stringify({
                      userMessage: {
                        userPrompt: body.userMessage,
                      },
                      branchName: body.branchName,
                    }),
                  },
                );
                if (!res.ok) {
                  const err = await res.text().catch(() => "Unknown error");
                  setResponseStatus(event, res.status);
                  return {
                    error: redactValues(err, [
                      creds.privateKey,
                      creds.publicKey,
                    ]),
                  };
                }
                return await res.json();
              } catch (err: any) {
                setResponseStatus(event, 500);
                return {
                  error: redactValues(
                    err?.message || "Failed to reach Builder agents-run API",
                    [creds.privateKey, creds.publicKey],
                  ),
                };
              }
            },
          );
        }),
      );

      // Env key management — framework keys are always included
      const frameworkEnvKeys = getFrameworkEnvKeys();
      {
        const envKeys = [...frameworkEnvKeys, ...(options.envKeys ?? [])];
        const allowedEnvKeyNames = envKeys.map(({ key }) => key);

        getH3App(nitroApp).use(
          `${P}/env-status`,
          defineEventHandler(async (event) => {
            const session = await getSession(event);
            const userEmail = session?.email;
            let orgId: string | undefined;
            if (userEmail) {
              try {
                const orgCtx = await getOrgContext(event);
                orgId = orgCtx.orgId ?? undefined;
              } catch (error) {
                if (!isMissingOrganizationTableError(error)) throw error;
              }
            }
            // One context for the whole sweep so the per-request secret memo is
            // shared, and one batched read per scope to fill it. Without this
            // every key pays its own four-scope waterfall.
            const requestContext = { userEmail, orgId };
            await runWithRequestContext(requestContext, () =>
              prefetchSecrets(allowedEnvKeyNames),
            );
            return Promise.all(
              envKeys.map(async (cfg) => {
                const effectiveDatabaseStatus = getEffectiveDatabaseEnvStatus(
                  cfg.key,
                );
                const configured =
                  effectiveDatabaseStatus ??
                  (await runWithRequestContext(requestContext, () =>
                    resolveSecret(cfg.key).then(Boolean),
                  ));
                return {
                  key: cfg.key,
                  label: cfg.label,
                  required: cfg.required ?? false,
                  configured,
                  ...(cfg.helpText ? { helpText: cfg.helpText } : {}),
                };
              }),
            );
          }),
        );

        getH3App(nitroApp).use(
          `${P}/env-vars`,
          defineEventHandler(async (event: H3Event) => {
            if (getMethod(event) !== "POST") {
              setResponseStatus(event, 405);
              return { error: "Method not allowed" };
            }

            const body = await readBody(event);
            const { vars, scope } = body as {
              vars?: Array<{ key: string; value: string }>;
              scope?: ScopedKeySaveRequestScope;
            };
            const unsupportedKeys = findUnsupportedScopedKeyNames(
              vars,
              allowedEnvKeyNames,
            );
            if (unsupportedKeys.length > 0) {
              setResponseStatus(event, 400);
              return {
                error: `Unsupported env key${unsupportedKeys.length === 1 ? "" : "s"}: ${unsupportedKeys.join(", ")}`,
              };
            }

            try {
              const result = await saveKeyValuesToScopedSecrets(
                event,
                vars,
                scope,
              );
              return { saved: result.saved, storage: "scoped-secrets" };
            } catch (err) {
              if (err instanceof ScopedKeyStorageError) {
                setResponseStatus(event, err.statusCode);
                return { error: err.message };
              }
              throw err;
            }
          }),
        );
      }

      getH3App(nitroApp).use(
        `${P}/agent-engine/api-key`,
        createAgentEngineApiKeyHandler(),
      );

      // GET /_agent-native/agent-engine/ollama-models — lists the models an
      // Ollama server actually has installed, so the provider setup form can
      // show real options instead of only the static suggestion list.
      getH3App(nitroApp).use(
        `${P}/agent-engine/ollama-models`,
        createAgentEngineOllamaModelsHandler(),
      );

      // GET /_agent-native/agent-engine/status — reports broad engine status
      // plus the chat setup snapshot used by interactive composers.
      getH3App(nitroApp).use(
        `${P}/agent-engine/status`,
        defineEventHandler(async (event) => {
          try {
            const statusStartedAt = Date.now();
            const { userEmail, orgId, orgScope } =
              await resolveAgentEngineStatusIdentity(event);
            const authUserId = (await getSession(event))?.authUserId;
            const directLoopbackRequest = isDirectLoopbackRequest(event);
            const requestOrigin = directLoopbackRequest
              ? `http://${getHeader(event, "host")}`
              : undefined;
            const status = await memoizeAgentEngineStatus(
              {
                userEmail,
                orgId,
                orgScope,
                isDirectLoopbackRequest: directLoopbackRequest,
              },
              async () =>
                await runWithRequestContext(
                  {
                    userEmail,
                    orgId,
                    ...(authUserId ? { authUserId } : {}),
                    ...(orgScope ? { orgScope } : {}),
                    isLoopbackRequest: isLocalDevLoopbackRequest(event),
                    isDirectLoopbackRequest: directLoopbackRequest,
                    ...(requestOrigin ? { requestOrigin } : {}),
                  },
                  async (): Promise<AgentEngineStatusResponse> => {
                    const deps = requestAgentEngineStatusDeps();
                    const engineStatus = await resolveAgentEngineStatus(deps);
                    const chatEligible = await isAgentChatAiSetupReady({
                      status: engineStatus,
                      detectFromUserSecrets: deps.detectFromUserSecrets,
                    });
                    return {
                      ...engineStatus,
                      chatEligible,
                      ...builderCreditsRefusalStatus(chatEligible),
                    };
                  },
                ),
            );
            const statusMs = Date.now() - statusStartedAt;
            if (statusMs >= 1_000) {
              console.warn(`[agent-engine/status] slow lookup ms=${statusMs}`);
            }
            return status;
          } catch (err) {
            // NOT `{ configured: false }`. A 200 saying "not configured" is an
            // authoritative answer to the client, so a DB blip here renders as
            // "connect an AI provider" and gates the composer. 503 maps to the
            // separate `unavailable` state, which keeps text editable but
            // blocks dispatch until a later status read can verify setup.
            console.error("[agent-engine/status] lookup failed", err);
            setResponseStatus(event, 503);
            return { error: "Could not read the agent engine configuration." };
          }
        }),
      );

      // POST /_agent-native/track — client-originated analytics events.
      // The browser `track()` helper POSTs `{ name, properties }` here so app
      // code can fan out to the SAME server-side providers (PostHog/Mixpanel/
      // etc.) that server `track()` reaches. Authenticated + first-party only:
      // the CSRF middleware above (mounted before route handlers) already
      // requires the X-Agent-Native-CSRF marker the client helper sends, and we
      // require a resolved session so this can't become an open relay. Events
      // are attributed to the resolved user/org — never a client-supplied id.
      // Best-effort: invalid bodies 400, everything else returns 204 and
      // provider errors are swallowed by the server `track()`.
      getH3App(nitroApp).use(
        `${P}/track`,
        defineEventHandler(async (event: H3Event) => {
          if (getMethod(event) !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          const session = await getSession(event);
          const userEmail = session?.email;
          if (!userEmail) {
            setResponseStatus(event, 401);
            return { error: "Authentication required" };
          }
          const body = await readBody(event).catch(() => undefined);
          const validation = validateTrackPayload(body);
          if (!validation.ok) {
            setResponseStatus(event, 400);
            return { error: validation.error ?? "Invalid tracking payload." };
          }

          // Attribute to the active org when the template uses orgs. The
          // registry's `track()` only carries `userId` in meta, so org context
          // rides along in properties — every built-in provider forwards
          // `properties` verbatim. Client-supplied properties never override
          // the server-resolved `org_id`.
          let orgId: string | null = null;
          try {
            const orgCtx = await getOrgContext(event);
            orgId = orgCtx.orgId ?? null;
          } catch (error) {
            if (!isMissingOrganizationTableError(error)) throw error;
          }

          const clientPlatform = readAnalyticsClientPlatformHeader(event);
          const properties: Record<string, unknown> = {
            ...(validation.properties ?? {}),
            ...(clientPlatform
              ? {
                  [ANALYTICS_CLIENT_PLATFORM_PROPERTY]: clientPlatform,
                }
              : {}),
            source: "client",
          };
          if (orgId) properties.org_id = orgId;

          // The browser cannot supply experiment attribution. Restore an
          // exposed first-run arm from server storage before tracking onboarding
          // events so the registry can replace, rather than trust, client tags.
          const isFirstRunOnboardingEvent =
            FIRST_RUN_ONBOARDING_EXPERIMENT_EVENT_NAMES.has(
              validation.name as string,
            ) && validation.properties?.flow === "first_run";

          // Best-effort — server `track()` swallows provider errors. We still
          // guard here so an unexpected throw can't surface to the browser.
          try {
            const browserSessionId = readBrowserSessionIdHeader(event);
            const trackingSource = {
              userId: userEmail,
              ...(session.authUserId ? { authUserId: session.authUserId } : {}),
              ...(browserSessionId ? { sessionId: browserSessionId } : {}),
              telemetryOrigin: "client" as const,
            };
            const builderSignupExperimentId =
              builderSignupClientFailureExperimentId(
                event,
                validation.name as string,
              );
            if (builderSignupExperimentId)
              Object.assign(trackingSource, { builderSignupExperimentId });
            const trackClientEvent = () =>
              track(validation.name as string, properties, trackingSource);
            if (isFirstRunOnboardingEvent) {
              await runWithRequestContext(
                {
                  userEmail,
                  ...(session.authUserId
                    ? { authUserId: session.authUserId }
                    : {}),
                },
                async () => {
                  try {
                    const { loadFirstRunBuilderCreditsV2Assignment } =
                      await import("../onboarding/first-run-builder-credits-experiment.js");
                    await loadFirstRunBuilderCreditsV2Assignment();
                  } catch {
                    console.error(
                      "[tracking] first-run onboarding assignment lookup failed",
                      { eventName: validation.name },
                    );
                  }
                  trackClientEvent();
                },
              );
            } else {
              trackClientEvent();
            }
          } catch {
            // best-effort
          }
          setResponseStatus(event, 204);
          return "";
        }),
      );

      // POST /_agent-native/agent-engine/disconnect — clear the default model
      // for the caller's organization (owners and admins only).
      getH3App(nitroApp).use(
        `${P}/agent-engine/disconnect`,
        createAgentEngineDisconnectHandler(),
      );

      // GET/PUT/DELETE /_agent-native/agent-loop-settings — org/user-scoped
      // ceiling for tool-calling loop iterations before the agent asks whether
      // it should keep going.
      getH3App(nitroApp).use(
        `${P}/agent-loop-settings`,
        defineEventHandler(async (event: H3Event) => {
          const session = await getSession(event);
          if (!session?.email) {
            setResponseStatus(event, 401);
            return { error: "unauthorized" };
          }

          const orgCtx = await getOrgContext(event);
          if (!orgCtx.orgId && hasForbiddenOrgScope(event)) {
            setResponseStatus(event, 403);
            return { error: "Organization scope is forbidden." };
          }
          if (!orgCtx.orgId && hasOrgScopeResolutionUnavailable(event)) {
            setResponseStatus(event, 503);
            return {
              error: "Organization scope is unavailable. Please retry.",
            };
          }
          const orgId = orgCtx.orgId;
          const ctx = { userEmail: session.email, orgId };
          const canUpdate = await canUpdateAgentLoopSettings(
            session.email,
            orgId,
          );

          const withContext = async () => ({
            ...(await readAgentLoopSettings(ctx)),
            canUpdate,
            orgId,
            orgName: orgCtx?.orgName ?? null,
            role: orgCtx?.role ?? null,
          });

          const method = getMethod(event);
          if (method === "GET") {
            return withContext();
          }

          if (method === "PUT") {
            if (!canUpdate) {
              setResponseStatus(event, 403);
              return {
                error: orgId
                  ? "Only organization owners and admins can change the agent step limit."
                  : "You cannot change the agent step limit.",
              };
            }
            const body = await readBody(event).catch(() => ({}));
            const validation = validateMaxIterationsInput(
              (body as any)?.maxIterations,
            );
            if (validation.ok === false) {
              setResponseStatus(event, 400);
              return { error: validation.error };
            }
            const updated = await writeAgentLoopSettings(ctx, validation.value);
            return {
              ...updated,
              canUpdate,
              orgId,
              orgName: orgCtx?.orgName ?? null,
              role: orgCtx?.role ?? null,
            };
          }

          if (method === "DELETE") {
            if (!canUpdate) {
              setResponseStatus(event, 403);
              return {
                error: orgId
                  ? "Only organization owners and admins can reset the agent step limit."
                  : "You cannot reset the agent step limit.",
              };
            }
            const updated = await resetAgentLoopSettings(ctx);
            return {
              ...updated,
              canUpdate,
              orgId,
              orgName: orgCtx?.orgName ?? null,
              role: orgCtx?.role ?? null,
            };
          }

          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }),
      );

      // ─── Usage & cost summary ────────────────────────────────────────
      // GET /_agent-native/usage?sinceDays=30
      // Returns spend broken down by label, model, app, and day for the
      // current user. Powers the Usage section in the agent settings panel.
      getH3App(nitroApp).use(
        `${P}/usage`,
        defineEventHandler(async (event: H3Event) => {
          const session = await getSession(event);
          if (!session?.email) {
            setResponseStatus(event, 401);
            return { error: "unauthorized" };
          }
          const sinceDaysParam = new URL(
            `${event.url?.pathname || "/"}${event.url?.search || ""}`,
            "http://x",
          ).searchParams.get("sinceDays");
          const sinceDays = Math.max(
            1,
            Math.min(365, Number(sinceDaysParam) || 30),
          );
          const { getUsageSummary, usageBillingForEngine } =
            await import("../usage/store.js");
          const [summary, engineName] = await Promise.all([
            getUsageSummary({
              ownerEmail: session.email,
              sinceMs: Date.now() - sinceDays * 86_400_000,
            }),
            detectUsageEngineName(event, session.email),
          ]);
          return {
            ...summary,
            billing: usageBillingForEngine(engineName),
          };
        }),
      );

      // ─── File upload primitive ──────────────────────────────────────
      // GET  /_agent-native/file-upload/status — report active provider
      // POST /_agent-native/file-upload        — upload a file, return { url }
      getH3App(nitroApp).use(
        `${P}/file-upload/status`,
        defineEventHandler(async (event) => {
          // resolveBuilderPrivateKey() reads per-user credentials from app_secrets
          // (DB), which requires request context (AsyncLocalStorage) to know which
          // user to scope by. Without runWithRequestContext() the ALS store is empty
          // and it falls back to process.env only — missing OAuth-connected users.
          const session = await getSession(event);
          const userEmail = session?.email;

          return userEmail
            ? runWithRequestContext(
                { userEmail, orgId: session?.orgId },
                getFileUploadStatusForRequest,
              )
            : getFileUploadStatusForRequest();
        }),
      );

      getH3App(nitroApp).use(
        `${P}/file-upload`,
        defineEventHandler(async (event: H3Event) => {
          if (getMethod(event) !== "POST") {
            setResponseStatus(event, 405);
            return { error: "Method not allowed" };
          }
          const parts = await readMultipartFormData(event);
          const filePart = parts?.find((p) => p.name === "file");
          if (!filePart?.data) {
            setResponseStatus(event, 400);
            return { error: "No file uploaded" };
          }

          // Reject files that exceed the upload size ceiling.
          if (filePart.data.length > DEFAULT_UPLOAD_MAX_FILE_BYTES) {
            setResponseStatus(event, 413);
            return {
              error: `File too large (max ${Math.round(DEFAULT_UPLOAD_MAX_FILE_BYTES / 1024 / 1024)} MB)`,
            };
          }

          // Reject executable/script MIME types.
          if (filePart.type && !isAllowedUploadMimeType(filePart.type)) {
            setResponseStatus(event, 415);
            return {
              error: `Unsupported file type: ${filePart.type}`,
            };
          }

          const session = await getSession(event);
          if (!session?.email) {
            setResponseStatus(event, 401);
            return { error: "Unauthorized" };
          }
          const userEmail = session.email;
          let result;
          try {
            result = await runWithRequestContext(
              { userEmail, orgId: session.orgId },
              () =>
                uploadFile({
                  reportBuilderReauthorization: true,
                  data: filePart.data,
                  filename: filePart.filename,
                  mimeType: filePart.type,
                  ownerEmail: userEmail,
                }),
            );
          } catch (error) {
            // A thrown provider error (e.g. an upstream API rejecting the
            // request) carries its own `status`/`statusCode`, which h3 would
            // otherwise surface verbatim to the client — indistinguishable
            // from this route's own deliberate 4xx responses above and
            // useless for the composer's generic "could not upload" copy.
            // Normalize to one clear failure instead of leaking whatever
            // status the active provider happened to respond with. Use 503
            // (not 502/504) since gateway statuses get rewritten by the CDN
            // layer anyway — see cdnSafeOriginStatus.
            const recovery = builderStorageRecovery(error);
            console.error(
              "[file-upload] provider upload failed",
              recovery ?? error,
            );
            setResponseStatus(event, 503);
            if (recovery === "operator")
              return {
                error:
                  "File storage is configured incorrectly on this deployment.",
                errorCode: "storage_misconfigured",
              };
            if (recovery === "reconnect") {
              return {
                error:
                  "Your Builder.io connection needs to be reconnected. Reconnect Builder in Settings → Integrations → Builder, then try again.",
                errorCode: "builder_oauth_reauthorization_required",
              };
            }
            return {
              error:
                "The configured storage provider could not upload this file. Try again or check Settings → File uploads.",
            };
          }

          if (result) {
            setResponseStatus(event, 201);
            return result;
          }

          setResponseStatus(event, 503);
          return {
            error:
              "No object storage is connected. Use Builder.io's managed storage (free) or add your own S3-compatible storage keys in Settings → File uploads.",
          };
        }),
      );

      getH3App(nitroApp).use(
        `${P}/staged-uploads`,
        lazyRouteHandler(async () => {
          const { createStagedUploadHandler } =
            await import("../staged-upload/route.js");
          return createStagedUploadHandler();
        }),
      );
      nitroApp.hooks?.hook?.("close", startStagedUploadSweep());

      // ─── Voice transcription (Whisper) ───────────────────────────────
      // POST /_agent-native/transcribe-voice — multipart audio → text
      getH3App(nitroApp).use(
        `${P}/transcribe-voice`,
        createTranscribeVoiceHandler(),
      );

      // ─── Speech synthesis ────────────────────────────────────────────
      // POST /_agent-native/speak — text → audio/mpeg bytes
      getH3App(nitroApp).use(`${P}/speak`, createSpeakHandler());

      // ─── Google realtime transcription session bridge ───────────────
      // POST /_agent-native/transcribe-stream/session — resolve the user's
      // Google service-account credential server-side, mint an opaque managed
      // streaming session in ai-services, and return the websocket URL.
      getH3App(nitroApp).use(
        `${P}/transcribe-stream/session`,
        createGoogleRealtimeSessionHandler(),
      );

      // ─── Voice provider status ───────────────────────────────────────
      // GET /_agent-native/voice-providers/status — which providers are
      // configured for the current user (powers the Settings UI pills).
      getH3App(nitroApp).use(
        `${P}/voice-providers/status`,
        createVoiceProvidersStatusHandler(),
      );

      // ─── Ad-hoc secrets (user-created keys) ────────────────────────────
      // Must mount before the generic /secrets handler to avoid shadowing.
      const adHocSecretHandler = privilegedRouteHandler(
        createAdHocSecretHandler(),
      );
      getH3App(nitroApp).use(`${P}/secrets/adhoc`, adHocSecretHandler);

      // ─── Secrets registry ────────────────────────────────────────────
      // GET    /_agent-native/secrets              — list registered secrets + status
      // POST   /_agent-native/secrets/:key         — write a secret value
      // DELETE /_agent-native/secrets/:key         — remove a secret value
      // POST   /_agent-native/secrets/:key/test    — re-run the validator
      const listSecretsHandler = createListSecretsHandler();
      const writeSecretHandler = privilegedRouteHandler(
        createWriteSecretHandler(),
      );
      const testSecretHandler = privilegedRouteHandler(
        createTestSecretHandler(),
      );

      getH3App(nitroApp).use(
        `${P}/secrets`,
        defineEventHandler(async (event: H3Event) => {
          const pathname = (event.url?.pathname || "")
            .replace(/^\/+/, "")
            .replace(/\/+$/, "");
          const parts = pathname ? pathname.split("/") : [];

          // Collection root — list handler.
          if (parts.length === 0) {
            return listSecretsHandler(event);
          }

          // /:key/test — re-validate stored value.
          if (parts.length === 2 && parts[1] === "test") {
            return testSecretHandler(event);
          }

          // /:key — write / delete a specific secret.
          if (parts.length === 1) {
            return writeSecretHandler(event);
          }

          setResponseStatus(event, 404);
          return { error: "Not found" };
        }),
      );

      // ─── Notifications inbox ──────────────────────────────────────────
      // GET    /_agent-native/notifications[?unread&limit&before]
      // GET    /_agent-native/notifications/count
      // POST   /_agent-native/notifications/:id/read
      // POST   /_agent-native/notifications/read-all
      // DELETE /_agent-native/notifications/:id
      getH3App(nitroApp).use(
        `${P}/notifications`,
        createNotificationsHandler(),
      );

      // ─── Extensions (sandboxed mini-app runtime + proxy) ────────────────
      try {
        const { ensureExtensionsTables, registerExtensionsShareable } =
          await import("../extensions/store.js");
        const { createExtensionsHandler } =
          await import("../extensions/routes.js");
        if (runBootDatabaseWork) ensureExtensionsTables().catch(() => {});
        registerExtensionsShareable();
        const extensionsHandler = createExtensionsHandler({
          extensionTools: options.extensionTools,
        });
        getH3App(nitroApp).use(`${P}/extensions`, extensionsHandler);
        // Legacy alias — the previous public API was /_agent-native/tools/*.
        // Mounted in addition to /extensions/* so any deployed iframes mid-flight
        // (or external integrations bookmarked the old path) keep working.
        getH3App(nitroApp).use(`${P}/tools`, extensionsHandler);

        // Extension-point slots — sub-system of extensions.
        const { ensureSlotTables } =
          await import("../extensions/slots/store.js");
        const { createSlotsHandler } =
          await import("../extensions/slots/routes.js");
        if (runBootDatabaseWork) ensureSlotTables().catch(() => {});
        getH3App(nitroApp).use(`${P}/slots`, createSlotsHandler());
      } catch {
        // Extensions module not available — skip
      }

      // ─── Data programs (stored server-side JS scripts + run cache) ─────
      try {
        const { ensureDataProgramTables, registerDataProgramsShareable } =
          await import("../data-programs/store.js");
        if (runBootDatabaseWork) ensureDataProgramTables().catch(() => {});
        registerDataProgramsShareable();
      } catch {
        // Data programs module not available — skip
      }

      // ─── Page-level legacy redirect: /tools → /extensions ──────────────
      // Catches direct browser navigation / bookmarks for the old page route
      // (`/tools`, `/tools/:id`) and 302s to the renamed equivalent under
      // `/extensions`. The framework API alias above (`/_agent-native/tools/*`)
      // is intentionally untouched — it stays mounted in parallel.
      //
      // Mounted with no path so the helper can do its own base-path stripping
      // (h3 mount-matching only allows base-path stripping for `/_agent-native`
      // and `/.well-known`). Returns undefined to fall through for anything
      // that isn't a `/tools` page navigation.
      getH3App(nitroApp).use(
        defineEventHandler((event) => {
          const method = getMethod(event);
          if (method !== "GET" && method !== "HEAD") return;
          const rawPath =
            event.url?.pathname ??
            String(event.node?.req?.url ?? event.path ?? "/").split("?")[0];
          const search = event.url?.search ?? "";
          const target = resolveLegacyToolsRedirect(rawPath, search);
          if (!target) return;
          setResponseStatus(event, 302);
          setResponseHeader(event, "Location", target);
          return "";
        }),
      );

      // ─── Agent run progress ───────────────────────────────────────────
      // GET    /_agent-native/runs[?active&limit]
      // GET    /_agent-native/runs/:id
      // DELETE /_agent-native/runs/:id
      getH3App(nitroApp).use(
        `${P}/runs`,
        createProgressHandler({ localApp: true }),
      );

      // ─── Automations API ──────────────────────────────────────────────
      // GET  /_agent-native/automations — list all automations (parsed triggers)
      // PATCH /_agent-native/automations — enable/disable a jobs/*.md automation
      // POST /_agent-native/automations/fire-test — emit test.event.fired
      getH3App(nitroApp).use(`${P}/automations`, createAutomationsHandler());

      // ─── Application State CRUD ──────────────────────────────────────
      // Auto-mounted so templates don't need boilerplate route files.

      // ─── User-scoped settings store ────────────────────────────────────
      // GET    /_agent-native/settings/:key   — read current user's value
      // PUT    /_agent-native/settings/:key   — write current user's value
      // DELETE /_agent-native/settings/:key   — clear current user's value
      //
      // Keys are auto-prefixed with `u:<email>:` so each user gets their
      // own row — no leakage between sessions sharing the same DB.
      getH3App(nitroApp).use(
        `${P}/settings`,
        defineEventHandler(async (event: H3Event) => {
          const rawKey =
            (event.url?.pathname || "").replace(/^\/+/, "").split("/")[0] || "";
          const key = rawKey.replace(/[^a-zA-Z0-9_-]/g, "");
          if (!key) {
            setResponseStatus(event, 404);
            return { error: "Settings key required" };
          }

          const session = await getSession(event);
          if (!session?.email) {
            setResponseStatus(event, 401);
            return { error: "unauthorized" };
          }

          const method = getMethod(event);
          const requestSource =
            (event.node?.req?.headers?.["x-request-source"] as
              | string
              | undefined) || undefined;

          if (method === "GET") {
            const value = await getUserSetting(session.email, key);
            if (!value) {
              setResponseStatus(event, 404);
              return { error: `No setting for ${key}` };
            }
            return value;
          }

          if (method === "PUT") {
            const body = await readBody(event);
            await putUserSetting(session.email, key, body, { requestSource });
            return body;
          }

          if (method === "DELETE") {
            await deleteUserSetting(session.email, key, { requestSource });
            return { ok: true };
          }

          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }),
      );

      // ─── Avatar routes ──────────────────────────────────────────────────
      // GET /_agent-native/avatar/:email — fetch any user's avatar (public)
      // PUT /_agent-native/avatar       — update current user's avatar (auth required)
      //
      // Only raster MIME types are accepted on write; SVG carries scripting risk
      // (data:image/svg+xml payloads can execute JS when rendered by browsers),
      // so it is explicitly excluded. Mirrors the SAFE_DATA_IMAGE allowlist in
      // packages/core/src/client/blocks/library/sanitize-html.ts.
      getH3App(nitroApp).use(
        `${P}/avatar`,
        defineEventHandler(async (event: H3Event) => {
          const method = getMethod(event);
          const emailParam = resolveAvatarEmailParam(
            event.url?.pathname || "",
            getConfiguredAppBasePath(),
          );

          if (method === "GET") {
            if (!emailParam) {
              setResponseStatus(event, 400);
              return { error: "email required" };
            }
            const data = await getSetting(
              `avatar:${decodeURIComponent(emailParam)}`,
            );
            // Removing a photo is a decision about this account, not about the
            // sign-in provider: the provider's picture must not come back and
            // make the remove control look like it did nothing.
            const removedOverride = await getSetting(
              `avatarRemoved:${decodeURIComponent(emailParam)}`,
            );
            if (
              (removedOverride as { removed?: boolean } | null)?.removed ===
              true
            ) {
              return { image: null };
            }
            const storedImage = (data as any)?.image;
            // A silhouette saved before it was recognized is not a photo either.
            if (
              typeof storedImage === "string" &&
              storedImage.trim() &&
              !isGoogleDefaultAvatarUrl(storedImage)
            ) {
              return { image: storedImage };
            }
            if (getBetterAuthSync()) {
              const adapter = await getBetterAuthInternalAdapter().catch(
                () => undefined,
              );
              const user = await adapter
                ?.findUserByEmail(decodeURIComponent(emailParam), {
                  includeAccounts: false,
                })
                // coercion-ok: an avatar miss must not turn a valid settings request into a 500.
                .catch(() => null);
              return {
                image: isGoogleProfileImageUrl(user?.user.image)
                  ? (user?.user.image ?? null)
                  : null,
              };
            }
            return { image: null };
          }

          if (method === "PUT") {
            const session = await getSession(event);
            if (!session?.email) {
              setResponseStatus(event, 401);
              return { error: "unauthorized" };
            }
            const body = await readBody(event);
            const { image } = body as { image?: string };
            if (!image || !AVATAR_RASTER_MIME.test(image)) {
              setResponseStatus(event, 400);
              return {
                error:
                  "image must be a data URI with a raster MIME type (png, jpeg, gif, or webp)",
              };
            }
            if (image.length > AVATAR_MAX_DATA_URL_LENGTH) {
              setResponseStatus(event, 413);
              return {
                error: `image must be at most ${AVATAR_MAX_DATA_URL_LENGTH} bytes`,
              };
            }
            const avatarOwner = session.email.trim().toLowerCase();
            // The photo is the one setting that is a small raster image by
            // design, so this write carries the inline-bytes exemption; the
            // MIME allowlist and the size cap above are what bound it.
            await putSetting(
              `avatar:${session.email}`,
              { image },
              { owner: avatarOwner, allowInlineImageBytes: true },
            );
            await deleteSetting(`avatarRemoved:${session.email}`, {
              owner: avatarOwner,
              requestSource: "avatar",
            });
            return { ok: true };
          }

          // DELETE /_agent-native/avatar — drop the current user's photo, so the
          // initials fallback shows again (auth required).
          if (method === "DELETE") {
            const session = await getSession(event);
            if (!session?.email) {
              setResponseStatus(event, 401);
              return { error: "unauthorized" };
            }
            const avatarOwner = session.email.trim().toLowerCase();
            await deleteSetting(`avatar:${session.email}`, {
              owner: avatarOwner,
              requestSource: "avatar",
            });
            await putSetting(
              `avatarRemoved:${session.email}`,
              { removed: true, at: Date.now() },
              { owner: avatarOwner, requestSource: "avatar" },
            );
            return { ok: true };
          }

          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }),
      );

      mountMcpConnectRoutes(
        getH3App(nitroApp),
        resolveCoreRoutesMcpOptions(options),
      );

      if (!options.disableOpenRoute) {
        // Stable deep-link route. External agents (MCP/A2A) surface
        // `/_agent-native/open?app=…&view=…&<recordId>=…` links; this resolves
        // the browser session, writes the one-shot `navigate` app-state command
        // the UI already drains, and 302s to the rendered SPA view. The auth
        // guard bypasses this exact path so it can serve its own login form.
        getH3App(nitroApp).use(
          `${P}/open`,
          createOpenRouteHandler({
            resolveOpenPath: options.resolveOpenPath,
            allowUnauthenticatedOpen: options.allowUnauthenticatedOpen,
          }),
        );
      }

      if (!options.disableEmbedRoute) {
        // POST /_agent-native/mcp/embed-error — telemetry sink for MCP App
        // embed shells. The shell runs in a sandboxed, opaque-origin iframe
        // (Codex, Cursor, ChatGPT, Claude) with no session cookie or CSRF
        // token, so this endpoint is intentionally unauthenticated and
        // CORS-open to the SAME sandbox origins as /embed/start. It forwards a
        // small, bounded diagnostic payload to Sentry via captureError so we
        // can see *why* an inline embed failed (handshake timeout, transplant
        // fetch status/CORS, auth, CSP) per host. Best-effort: always 204,
        // never throws, body capped, no client-trusted identity.
        getH3App(nitroApp).use(
          `${P}/mcp/embed-error`,
          defineEventHandler(async (event: H3Event) => {
            const origin = getHeader(event, "origin");
            if (origin && isMcpEmbedCorsOrigin(origin)) {
              setResponseHeader(event, "Access-Control-Allow-Origin", origin);
              setResponseHeader(event, "Vary", "Origin");
              setResponseHeader(
                event,
                "Access-Control-Allow-Methods",
                "POST,OPTIONS",
              );
              setResponseHeader(
                event,
                "Access-Control-Allow-Headers",
                MCP_EMBED_CORS_ALLOW_HEADERS,
              );
            }
            const method = getMethod(event);
            if (method === "OPTIONS") {
              setResponseStatus(event, 204);
              return "";
            }
            if (method !== "POST") {
              setResponseStatus(event, 405);
              return { error: "Method not allowed" };
            }
            const body = await readBody(event).catch(() => undefined);
            const rec =
              body && typeof body === "object" && !Array.isArray(body)
                ? (body as Record<string, unknown>)
                : {};
            const str = (value: unknown, max: number): string | undefined =>
              typeof value === "string" && value
                ? value.slice(0, max)
                : undefined;
            const message = str(rec.message, 500) ?? "MCP embed failed";
            try {
              captureError(new Error(message), {
                route: `${P}/mcp/embed-error`,
                method: "POST",
                userAgent:
                  str(rec.userAgent, 300) ?? getHeader(event, "user-agent"),
                tags: {
                  source: "mcp-embed-shell",
                  embed_stage: str(rec.stage, 60),
                  embed_render_mode: str(rec.renderMode, 40),
                  embed_host: str(rec.host, 160),
                  embed_bridge: str(rec.bridge, 40),
                },
                extra: {
                  embedUrl: str(rec.url, 600),
                  httpStatus:
                    typeof rec.status === "number"
                      ? rec.status
                      : str(rec.status, 40),
                  detail: str(rec.detail, 1200),
                  origin,
                },
              });
            } catch {
              // Observability must never throw back into the request path.
            }
            setResponseStatus(event, 204);
            return "";
          }),
        );
      }

      resolveInit();
    } catch (error) {
      // Do NOT rethrow. Nitro invokes plugins as `try { plugin(app) } catch`,
      // which cannot catch an async rejection, so rethrowing here surfaces as
      // an unhandledRejection: Node exits, the serverless container dies, and
      // every in-flight request on it returns a bare 502. `rejectInit` already
      // routes this failure to the readiness gate, which answers the affected
      // paths with a retryable 503 instead.
      rejectBuilderSignupReady(error);
      rejectInit(error);
    }
  };
}

/**
 * Default core routes plugin — mount with no configuration needed.
 *
 * Usage in templates:
 * ```ts
 * // server/plugins/core-routes.ts
 * export { defaultCoreRoutesPlugin as default } from "@agent-native/core/server";
 * ```
 */
export const defaultCoreRoutesPlugin: NitroPluginDef = createCoreRoutesPlugin({
  googleOAuthManagedConnection: "not_applicable",
});
