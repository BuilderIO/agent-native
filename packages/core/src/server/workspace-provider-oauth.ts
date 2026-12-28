import crypto from "node:crypto";

import {
  deleteCookie,
  defineEventHandler,
  getCookie,
  getMethod,
  getQuery,
  getRequestHeader,
  setCookie,
  setResponseStatus,
  type H3Event,
} from "h3";

import { getAppConfig } from "../app-config/index.js";
import {
  getWorkspaceConnectionOAuth,
  getWorkspaceConnectionProvider,
  SLACK_PUBLIC_HISTORY_OAUTH_SCOPES,
  type WorkspaceConnectionProvider,
} from "../connections/catalog.js";
import {
  GOOGLE_SUITE_DEFAULT_PROVIDER_IDS,
  googleSuiteScopes,
  isGoogleSuiteProviderId,
  isGoogleSuiteScopeSet,
  parseGoogleSuiteProviderIds,
  type GoogleSuiteProviderId,
} from "../connections/google-suite.js";
import {
  isSigmaApiBaseUrl,
  normalizeSigmaApiBaseUrl,
  SIGMA_DEFAULT_API_BASE_URL,
} from "../connections/sigma-api.js";
import { getDbExec, withDbExec } from "../db/client.js";
import { GOOGLE_SUITE_LAB } from "../labs/core-labs.js";
import { registerLabs } from "../labs/registry.js";
import { getUserLabEnabled } from "../labs/store.js";
import {
  OAuthAccountOwnedByOtherUserError,
  getOAuthTokens,
  saveOAuthTokens,
  setOAuthDisplayName,
} from "../oauth-tokens/store.js";
import { getRegisteredAppRoles, resolveAppRole } from "../org/app-roles.js";
import { getOrgContext } from "../org/context.js";
import { decryptSecretValue, encryptSecretValue } from "../secrets/crypto.js";
import {
  readAppSecret,
  readAppSecretMeta,
  writeAppSecret,
} from "../secrets/storage.js";
import { reconcileGoogleSuiteConnections } from "../workspace-connections/google-account.js";
import {
  getWorkspaceConnectionAppAccess,
  getWorkspaceConnectionGrant,
  listWorkspaceConnections,
  normalizeOAuthScope,
  upsertWorkspaceConnection,
  upsertWorkspaceConnectionGrant,
} from "../workspace-connections/store.js";
import {
  getSession,
  redirectWithStagedCookies,
  safeReturnPath,
} from "./auth.js";
import { resolveSecret } from "./credential-provider.js";
import { canonicalFrameworkPathname } from "./framework-route-prefix.js";
import {
  DESKTOP_OAUTH_HANDOFF_HEADER,
  decodeOAuthState,
  desktopOAuthHandoffScheme,
  encodeOAuthState,
  getAppUrl,
  logOAuthStateDecodeFailure,
  oauthErrorPage,
  resolveOAuthRedirectUri,
  workspaceOAuthFlowCookieName,
  type OAuthStatePayload,
} from "./google-oauth.js";
import {
  PRIVILEGED_OPERATION_REFUSED_MESSAGE,
  refusesPrivilegedOAuthCallback,
} from "./privileged-operation.js";
import { queryEchoSafeRedirect } from "./query-echo-safe-redirect.js";
import { runWithRequestContext } from "./request-context.js";

export const WORKSPACE_PROVIDER_OAUTH_PROVIDERS = [
  "figma",
  "gmail",
  "google_calendar",
  "google_docs",
  "google_drive",
  "bigquery",
  "google_sheets",
  "google_slides",
  "github",
  "hubspot",
  "salesforce",
  "jira",
  "sentry",
  "notion",
  "sigma",
  "slack",
  "zoom",
] as const;

export type GenericWorkspaceOAuthProvider =
  (typeof WORKSPACE_PROVIDER_OAUTH_PROVIDERS)[number];

const SUPPORTED_PROVIDERS = new Set<string>(WORKSPACE_PROVIDER_OAUTH_PROVIDERS);
// Whether one upstream account (a portal, an org, a site) is linked by each
// user separately, so each owner gets its own token row. A provider that
// starts owner-scoping after connections were saved must keep those
// connections on their bare-id rows, which only their owner can rewrite.
const OWNER_SCOPED_ACCOUNTS: Readonly<
  Record<GenericWorkspaceOAuthProvider, boolean>
> = {
  figma: false,
  gmail: false,
  google_calendar: false,
  google_docs: false,
  google_drive: false,
  bigquery: false,
  google_sheets: false,
  google_slides: false,
  github: false,
  hubspot: true,
  salesforce: true,
  jira: true,
  sentry: false,
  notion: false,
  sigma: true,
  slack: true,
  zoom: true,
};
const FLOW_TTL_SECONDS = 10 * 60;
const PROVIDER_REQUEST_TIMEOUT_MS = 10_000;
const PROVIDER_RESPONSE_MAX_BYTES = 256 * 1024;
const SALESFORCE_PRODUCTION_LOGIN_URL = "https://login.salesforce.com";
const SALESFORCE_SANDBOX_LOGIN_URL = "https://test.salesforce.com";
const SIGMA_OAUTH_CLIENTS_SECRET = "SIGMA_OAUTH_CLIENT_REGISTRATIONS";
const WORKSPACE_OAUTH_ADMIN_ERROR =
  "This shared connection requires organization or app-admin access. Personal connections can be connected by any workspace member.";
import { OAUTH_ACCOUNT_ALREADY_LINKED_ERROR } from "../connections/oauth-callback-error.js";

const OAUTH_ACCOUNT_OWNERSHIP_ERROR =
  "This account is already linked to another user. Choose a different account to connect.";

export type WorkspaceProviderOAuthScope = "user" | "organization" | "app";

export function isWorkspaceProviderOAuthScope(
  value: unknown,
): value is WorkspaceProviderOAuthScope {
  return value === "user" || value === "organization" || value === "app";
}

export function isGoogleWorkspaceOAuthProvider(provider: string): boolean {
  return (
    provider === "gmail" ||
    provider === "google_calendar" ||
    provider === "google_docs" ||
    provider === "google_drive" ||
    provider === "bigquery" ||
    provider === "google_sheets" ||
    provider === "google_slides"
  );
}

export function shouldUseRootGoogleOAuthCallback(
  provider: GenericWorkspaceOAuthProvider,
): boolean {
  return isGoogleWorkspaceOAuthProvider(provider);
}

export async function hasWorkspaceProviderOAuthCredentials(
  provider: GenericWorkspaceOAuthProvider,
): Promise<boolean> {
  if (provider === "sigma") return true;
  const [clientId, clientSecret] =
    await resolveProviderClientCredentials(provider);
  return Boolean(clientId && clientSecret);
}

export interface WorkspaceProviderOAuthFlow {
  provider: GenericWorkspaceOAuthProvider;
  flowId: string;
  verifier: string;
  redirectUri: string;
  owner: string;
  orgId?: string;
  appId: string;
  scope: WorkspaceProviderOAuthScope;
  requestedScopes?: string[];
  optionalScopes?: string[];
  /**
   * Google services this consent also covers. Their scopes ride on the same
   * request, but only the connection being made records them; the others are
   * reconciled from what the token actually holds.
   */
  suiteProviders?: GoogleSuiteProviderId[];
  targetAccountEmail?: string;
  personalTarget?: { connectionId: string; accountId: string };
  /** This flow re-asks Google for access a previous consent left unticked. */
  consentRetry?: true;
  returnUrl?: string;
  salesforceLoginUrl?: string;
  sigmaApiBaseUrl?: string;
  sigmaAuthorizationUrl?: string;
  sigmaTokenUrl?: string;
  sigmaOAuthClientId?: string;
  sigmaOAuthClientSecret?: string;
  sigmaTokenEndpointAuthMethod?:
    | "none"
    | "client_secret_basic"
    | "client_secret_post";
  expiresAt: number;
}

function isWorkspaceProviderOAuthFlow(
  value: unknown,
): value is WorkspaceProviderOAuthFlow {
  const flow = record(value);
  const target = record(flow?.personalTarget);
  return Boolean(
    flow &&
    typeof flow.provider === "string" &&
    SUPPORTED_PROVIDERS.has(flow.provider as GenericWorkspaceOAuthProvider) &&
    typeof flow.flowId === "string" &&
    flow.flowId.length > 0 &&
    typeof flow.verifier === "string" &&
    flow.verifier.length > 0 &&
    typeof flow.redirectUri === "string" &&
    flow.redirectUri.length > 0 &&
    typeof flow.owner === "string" &&
    flow.owner.length > 0 &&
    (flow.orgId === undefined || typeof flow.orgId === "string") &&
    typeof flow.appId === "string" &&
    flow.appId.length > 0 &&
    isWorkspaceProviderOAuthScope(flow.scope) &&
    (flow.requestedScopes === undefined ||
      (Array.isArray(flow.requestedScopes) &&
        flow.requestedScopes.length > 0 &&
        flow.requestedScopes.every(
          (scope) => typeof scope === "string" && scope.length > 0,
        ) &&
        new Set(flow.requestedScopes).size === flow.requestedScopes.length)) &&
    (flow.optionalScopes === undefined ||
      (Array.isArray(flow.optionalScopes) &&
        flow.optionalScopes.every(
          (scope) => typeof scope === "string" && scope.length > 0,
        ))) &&
    (flow.suiteProviders === undefined ||
      (Array.isArray(flow.suiteProviders) &&
        flow.suiteProviders.every(isGoogleSuiteProviderId))) &&
    (flow.personalTarget === undefined ||
      (typeof target?.connectionId === "string" &&
        typeof target.accountId === "string")) &&
    (flow.targetAccountEmail === undefined ||
      isTargetAccountEmail(flow.targetAccountEmail)) &&
    (flow.consentRetry === undefined || flow.consentRetry === true) &&
    (flow.returnUrl === undefined || typeof flow.returnUrl === "string") &&
    (flow.salesforceLoginUrl === undefined ||
      typeof flow.salesforceLoginUrl === "string") &&
    (flow.provider !== "sigma" ||
      (isSigmaApiBaseUrl(flow.sigmaApiBaseUrl) &&
        isSigmaOAuthEndpoint(
          flow.sigmaAuthorizationUrl,
          flow.sigmaApiBaseUrl,
        ) &&
        isSigmaOAuthEndpoint(flow.sigmaTokenUrl, flow.sigmaApiBaseUrl) &&
        typeof flow.sigmaOAuthClientId === "string" &&
        flow.sigmaOAuthClientId.length > 0 &&
        (flow.sigmaOAuthClientSecret === undefined ||
          typeof flow.sigmaOAuthClientSecret === "string") &&
        (flow.sigmaTokenEndpointAuthMethod === "none" ||
          flow.sigmaTokenEndpointAuthMethod === "client_secret_basic" ||
          flow.sigmaTokenEndpointAuthMethod === "client_secret_post"))) &&
    typeof flow.expiresAt === "number" &&
    Number.isFinite(flow.expiresAt),
  );
}

export function workspaceProviderOAuthPath(
  provider: GenericWorkspaceOAuthProvider,
  phase: "start" | "callback",
): string {
  return `/_agent-native/connections/oauth/${provider}/${phase}`;
}

export function createWorkspaceProviderOAuthHandler(
  provider: GenericWorkspaceOAuthProvider,
  phase: "start" | "callback",
) {
  if (!SUPPORTED_PROVIDERS.has(provider)) {
    throw new Error(`Unsupported workspace OAuth provider: ${provider}`);
  }
  return defineEventHandler((event) =>
    phase === "start"
      ? handleWorkspaceProviderOAuthStart(event, provider)
      : handleWorkspaceProviderOAuthCallback(event, provider),
  );
}

export function oauthFlowFailure(
  event: H3Event,
  status: number,
  message: string,
): Response | { error: string } {
  setResponseStatus(event, status);
  const accept = getRequestHeader(event, "accept") ?? "";
  if (!accept.includes("text/html")) return { error: message };
  return oauthErrorPage(message, status);
}

function oauthAccountOwnershipFailure(
  event: H3Event,
  error: unknown,
  returnPath: string | undefined,
  accountLabel: string,
): Response | { error: string } | null {
  if (!(error instanceof OAuthAccountOwnedByOtherUserError)) return null;
  const accept = getRequestHeader(event, "accept") ?? "";
  if (returnPath && accept.includes("text/html")) {
    const returnUrl = new URL(getAppUrl(event, returnPath));
    returnUrl.searchParams.set(
      "oauth_error",
      OAUTH_ACCOUNT_ALREADY_LINKED_ERROR,
    );
    returnUrl.searchParams.set("oauth_account", accountLabel);
    return queryEchoSafeRedirect(
      event,
      redirectWithStagedCookies(event, returnUrl.href),
    );
  }
  setResponseStatus(event, error.statusCode);
  if (!accept.includes("text/html")) {
    return { error: OAUTH_ACCOUNT_OWNERSHIP_ERROR };
  }
  return oauthErrorPage(OAUTH_ACCOUNT_OWNERSHIP_ERROR, error.statusCode, {
    backHref: "/",
    backLabel: "Back to app",
  });
}

export async function handleWorkspaceProviderOAuthStart(
  event: H3Event,
  providerId: GenericWorkspaceOAuthProvider,
): Promise<Response | Record<string, unknown>> {
  if (getMethod(event) !== "GET") return methodNotAllowed(event);
  const session = await getSession(event);
  if (!session?.email) return unauthorized(event);
  const query = getQuery(event);
  const requestedScope = parseWorkspaceProviderOAuthScope(text(query.scope));
  if (!requestedScope) {
    return oauthFlowFailure(
      event,
      400,
      "OAuth connection scope must be user, organization, or app.",
    );
  }
  if (isPersonalProviderOAuth(providerId) && requestedScope !== "user") {
    return oauthFlowFailure(
      event,
      403,
      "This provider requires personal OAuth consent.",
    );
  }
  const requestedAppId = text(query.appId);
  const appId =
    providerId === "sigma"
      ? currentWorkspaceProviderOAuthAppId()
      : requestedAppId
        ? normalizedAppIdOrNull(requestedAppId)
        : currentWorkspaceProviderOAuthAppId();
  if (!appId && providerId !== "sigma") {
    return oauthFlowFailure(
      event,
      400,
      requestedAppId
        ? "OAuth appId is invalid."
        : "OAuth start requires an app id.",
    );
  }
  if (
    !appId ||
    (providerId === "sigma" &&
      (requestedScope !== "user" ||
        (requestedAppId && normalizedAppIdOrNull(requestedAppId) !== appId)))
  ) {
    return oauthFlowFailure(
      event,
      403,
      "This Sigma OAuth request does not match the current app.",
    );
  }
  const orgContext = await requireWorkspaceProviderOAuthAccess(
    event,
    appId,
    requestedScope,
  );
  if (!orgContext) {
    return oauthFlowFailure(event, 403, WORKSPACE_OAUTH_ADMIN_ERROR);
  }
  const orgId = orgContext.orgId;
  if (!orgId) {
    return oauthFlowFailure(event, 403, WORKSPACE_OAUTH_ADMIN_ERROR);
  }
  const provider = requiredProvider(providerId);
  const requestedScopes = parseRequestedWorkspaceOAuthScopes(
    query.requestedScopes,
    provider.oauth.scopes,
  );
  if (requestedScopes === null) {
    return oauthFlowFailure(
      event,
      400,
      "Requested OAuth scopes are invalid or unsupported.",
    );
  }
  const optionalScopes = parseRequestedWorkspaceOAuthScopes(
    query.optionalScopes,
    provider.oauth.scopes,
  );
  if (optionalScopes === null) {
    return oauthFlowFailure(
      event,
      400,
      "Optional OAuth scopes are invalid or unsupported.",
    );
  }
  const requestedSuite = parseGoogleSuiteProviderIds(text(query.suite));
  if (requestedSuite === null) {
    return oauthFlowFailure(
      event,
      400,
      "Google suite must name Gmail, Google Calendar, or Google Drive.",
    );
  }
  if (
    requestedSuite &&
    (requestedScope !== "user" || !isGoogleSuiteProviderId(provider.id))
  ) {
    return oauthFlowFailure(
      event,
      400,
      "A Google suite connection must be a personal Gmail, Calendar, or Drive connection.",
    );
  }
  const suiteProviders = await resolveGoogleSuiteRequest({
    provider,
    requestedSuite,
    scope: orgContext.oauthScope,
    email: session.email,
    orgId,
  });
  const targetAccountEmail = text(query.targetAccountEmail);
  if (targetAccountEmail && !isTargetAccountEmail(targetAccountEmail)) {
    return oauthFlowFailure(event, 400, "Target account email is invalid.");
  }
  const salesforceLoginUrl =
    providerId === "salesforce"
      ? resolveSalesforceOAuthLoginUrl(text(query.environment))
      : undefined;
  if (providerId === "salesforce" && !salesforceLoginUrl) {
    return oauthFlowFailure(
      event,
      400,
      "Salesforce environment must be production or sandbox.",
    );
  }
  const useRootGoogleCallback = shouldUseRootGoogleOAuthCallback(providerId);
  const redirectUri = resolveOAuthRedirectUri(
    event,
    useRootGoogleCallback
      ? "/_agent-native/google/callback"
      : workspaceProviderOAuthPath(providerId, "callback"),
    {
      allowRootCallback: useRootGoogleCallback,
      appScopedCallback: !useRootGoogleCallback,
    },
  );
  if (!redirectUri) {
    return oauthFlowFailure(event, 400, "Invalid OAuth redirect URI.");
  }
  if (useRootGoogleCallback) {
    let parsedRedirectUri: URL;
    try {
      parsedRedirectUri = new URL(redirectUri);
    } catch {
      return oauthFlowFailure(event, 400, "Invalid OAuth redirect URI.");
    }
    if (
      canonicalFrameworkPathname(parsedRedirectUri.pathname) !==
        "/_agent-native/google/callback" ||
      parsedRedirectUri.search ||
      parsedRedirectUri.hash
    ) {
      return oauthFlowFailure(
        event,
        400,
        "Google workspace OAuth must use the shared callback.",
      );
    }
  }
  return runWithRequestContext(
    { userEmail: session.email, orgId },
    async () => {
      const [clientId, clientSecret] =
        providerId === "sigma"
          ? [null, null]
          : await resolveProviderClientCredentials(providerId);
      if (providerId !== "sigma" && (!clientId || !clientSecret)) {
        return oauthFlowFailure(
          event,
          503,
          `${provider.label} OAuth client credentials are not configured.`,
        );
      }
      const verifier = crypto.randomBytes(48).toString("base64url");
      const challenge = crypto
        .createHash("sha256")
        .update(verifier)
        .digest("base64url");
      const flowId = crypto.randomUUID();
      const requestedReturnUrl = text(query.return);
      const returnUrl = requestedReturnUrl
        ? safeReturnPath(requestedReturnUrl)
        : undefined;
      const state = encodeOAuthState({
        redirectUri,
        owner: session.email,
        orgId,
        app: appId,
        scope: orgContext.oauthScope,
        ...(useRootGoogleCallback
          ? {
              provider: providerId,
              handoffScheme: desktopOAuthHandoffScheme(
                getRequestHeader(event, DESKTOP_OAUTH_HANDOFF_HEADER),
              ),
            }
          : {}),
        flowId,
      });
      const flow: WorkspaceProviderOAuthFlow = {
        provider: providerId,
        flowId,
        verifier,
        redirectUri,
        owner: session.email,
        orgId,
        appId,
        scope: orgContext.oauthScope,
        ...(requestedScopes ? { requestedScopes } : {}),
        ...(optionalScopes ? { optionalScopes } : {}),
        ...(suiteProviders ? { suiteProviders } : {}),
        ...(targetAccountEmail ? { targetAccountEmail } : {}),
        ...(query.consentRetry === "1" ? { consentRetry: true as const } : {}),
        ...(returnUrl ? { returnUrl } : {}),
        ...(salesforceLoginUrl ? { salesforceLoginUrl } : {}),
        expiresAt: Date.now() + FLOW_TTL_SECONDS * 1_000,
      };
      if (providerId === "sigma") {
        const sigmaApiBaseUrl = normalizeSigmaApiBaseUrl(
          text(query.baseUrl) ?? SIGMA_DEFAULT_API_BASE_URL,
        );
        if (!sigmaApiBaseUrl) {
          return oauthFlowFailure(
            event,
            400,
            "Choose a supported Sigma API region.",
          );
        }
        try {
          const metadata = await discoverSigmaOAuthMetadata(sigmaApiBaseUrl);
          const client = await loadOrCreateSigmaOAuthClient({
            owner: session.email,
            appId,
            redirectUri,
            apiBaseUrl: sigmaApiBaseUrl,
            registrationUrl: metadata.registrationUrl,
          });
          Object.assign(flow, {
            sigmaApiBaseUrl,
            sigmaAuthorizationUrl: metadata.authorizationUrl,
            sigmaTokenUrl: metadata.tokenUrl,
            sigmaOAuthClientId: client.clientId,
            ...(client.clientSecret
              ? { sigmaOAuthClientSecret: client.clientSecret }
              : {}),
            sigmaTokenEndpointAuthMethod: client.tokenEndpointAuthMethod,
          });
        } catch (error) {
          return oauthFlowFailure(
            event,
            502,
            error instanceof Error
              ? error.message
              : "Sigma OAuth setup failed. Try again.",
          );
        }
      }
      // Extra permissions protect the same account's other apps. Keep them
      // out of the flow's app grant and off untargeted authorization URLs.
      let consentOptions = optionalScopes;
      const targetId = text(query.targetConnectionId);
      if (targetId && isPersonalProviderOAuth(providerId)) {
        const accounts = await listWorkspaceConnections({
          provider: providerId,
        });
        const target = accounts.find((account) => account.id === targetId);
        if (
          !target?.accountId ||
          !ownsPersonalTarget(target, providerId, session.email, orgId)
        )
          return oauthFlowFailure(
            event,
            403,
            "This account is unavailable for reconnection.",
          );
        const grant = await getWorkspaceConnectionGrant(target.id, appId);
        if (
          !getWorkspaceConnectionAppAccess(target, appId, grant ? [grant] : [])
            .available
        )
          return oauthFlowFailure(
            event,
            403,
            "Grant this app access before reconnecting this account.",
          );
        flow.personalTarget = {
          connectionId: target.id,
          accountId: target.accountId,
        };
        consentOptions = mergeWorkspaceOAuthValues(
          optionalScopes ?? [],
          target.scopes.filter((scope) =>
            provider.oauth.scopes.includes(scope),
          ),
        );
      }
      setCookie(
        event,
        flowCookieName(providerId, flowId),
        encryptSecretValue(JSON.stringify(flow)),
        {
          httpOnly: true,
          secure: redirectUri.startsWith("https://"),
          sameSite: "lax",
          path: "/",
          maxAge: FLOW_TTL_SECONDS,
        },
      );
      const authorizationUrl = buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: providerId === "sigma" ? flow.sigmaOAuthClientId! : clientId!,
        redirectUri,
        state,
        challenge,
        // Only a reconnect names its account. Hinting the signed-in user's own
        // email on a plain connect pins Google to that account, so a second
        // account can never be chosen.
        loginHint: targetAccountEmail,
        includeGrantedScopes: sharesGoogleTokenRow(provider),
        ...(suiteProviders
          ? { suiteScopes: googleSuiteScopes(suiteProviders) }
          : {}),
        ...(requestedScopes || consentOptions
          ? {
              requestedScopes:
                requestedScopes ?? defaultAuthorizationScopes(provider),
              optionalScopes: consentOptions,
            }
          : {}),
        ...(providerId === "sigma"
          ? {
              authorizationUrl: flow.sigmaAuthorizationUrl,
              resource: `${flow.sigmaApiBaseUrl}/v2`,
            }
          : {}),
        ...(salesforceLoginUrl
          ? {
              authorizationUrl: salesforceOAuthEndpoint(
                salesforceLoginUrl,
                "authorize",
              ),
            }
          : {}),
      });
      return redirectWithStagedCookies(event, authorizationUrl);
    },
  );
}

export async function handleWorkspaceProviderOAuthCallback(
  event: H3Event,
  providerId: GenericWorkspaceOAuthProvider,
): Promise<Response | Record<string, unknown>> {
  if (getMethod(event) !== "GET") return methodNotAllowed(event);
  const session = await getSession(event);
  if (!session?.email) return unauthorized(event);
  if (refusesPrivilegedOAuthCallback(session.email, event)) {
    return oauthFlowFailure(event, 403, PRIVILEGED_OPERATION_REFUSED_MESSAGE);
  }
  const query = getQuery(event);
  const code = text(query.code);
  const stateParam = text(query.state);
  const providerError = text(query.error);
  if (providerError) {
    return oauthFlowFailure(
      event,
      400,
      "OAuth authorization was not completed.",
    );
  }
  if (!code || !stateParam) {
    return oauthFlowFailure(
      event,
      400,
      "OAuth callback is missing code or state.",
    );
  }
  const state = decodeOAuthState(stateParam, "");
  if (!state.ok) {
    logOAuthStateDecodeFailure(event, state.reason, providerId);
    return oauthFlowFailure(
      event,
      400,
      "OAuth state rejected: state is missing, malformed, or has an invalid signature. Start the connection again.",
    );
  }
  if (!state.flowId) {
    return oauthFlowFailure(
      event,
      400,
      "OAuth state rejected: state is missing, malformed, or has an invalid signature. Start the connection again.",
    );
  }
  const storedFlow = readStoredFlow(event, providerId, state.flowId);
  if (!storedFlow.flow) {
    return oauthFlowFailure(
      event,
      400,
      `OAuth flow cookie ${storedFlow.reason}.`,
    );
  }
  const flow = storedFlow.flow;
  if (isPersonalProviderOAuth(providerId) && flow.scope !== "user") {
    return oauthFlowFailure(
      event,
      403,
      "This provider requires personal OAuth consent.",
    );
  }
  if (providerId === "sigma" && !sigmaOAuthFlowMatchesCurrentApp(flow)) {
    return oauthFlowFailure(
      event,
      403,
      "This Sigma OAuth request does not match the current app.",
    );
  }
  const orgContext = await requireWorkspaceProviderOAuthAccess(
    event,
    flow.appId,
    flow.scope,
  );
  if (!orgContext) {
    return oauthFlowFailure(event, 403, WORKSPACE_OAUTH_ADMIN_ERROR);
  }
  const orgId = orgContext.orgId;
  if (!orgId) {
    return oauthFlowFailure(event, 403, WORKSPACE_OAUTH_ADMIN_ERROR);
  }
  const stateError = workspaceProviderOAuthFlowInvalidReason({
    flow,
    state,
    provider: providerId,
    sessionEmail: session.email,
    sessionOrgId: orgId,
  });
  if (stateError) {
    return oauthFlowFailure(
      event,
      400,
      `OAuth state rejected: ${stateError}. Start the connection again.`,
    );
  }
  deleteCookie(event, storedFlow.cookieName, { path: "/" });
  const provider = requiredProvider(providerId);
  return runWithRequestContext(
    { userEmail: session.email, orgId },
    async () => {
      let clientId: string;
      let clientSecret: string;
      if (providerId === "sigma") {
        if (!flow.sigmaOAuthClientId) {
          return oauthFlowFailure(
            event,
            503,
            "Sigma OAuth client registration is missing. Start the connection again.",
          );
        }
        clientId = flow.sigmaOAuthClientId;
        clientSecret = flow.sigmaOAuthClientSecret ?? "";
      } else {
        const credentials = await resolveProviderClientCredentials(providerId);
        if (!credentials[0] || !credentials[1]) {
          return oauthFlowFailure(
            event,
            503,
            `${provider.label} OAuth client credentials are not configured.`,
          );
        }
        [clientId, clientSecret] = credentials;
      }
      const exchangeInput: Parameters<
        typeof exchangeWorkspaceProviderOAuthCode
      >[0] = {
        providerId,
        provider,
        clientId,
        clientSecret: clientSecret ?? "",
        code,
        verifier: flow.verifier,
        redirectUri: flow.redirectUri,
        ...(providerId === "salesforce"
          ? {
              tokenUrl: salesforceOAuthEndpoint(
                flow.salesforceLoginUrl ?? SALESFORCE_PRODUCTION_LOGIN_URL,
                "token",
              ),
            }
          : {}),
        ...(providerId === "sigma"
          ? {
              sigma: {
                apiBaseUrl: flow.sigmaApiBaseUrl!,
                tokenUrl: flow.sigmaTokenUrl!,
                tokenEndpointAuthMethod: flow.sigmaTokenEndpointAuthMethod!,
              },
            }
          : {}),
      };
      let tokens: Record<string, unknown>;
      try {
        tokens = await exchangeWorkspaceProviderOAuthCode(exchangeInput);
      } catch (error) {
        if (error instanceof OAuthTokenExchangeError && error.isClientError) {
          return oauthFlowFailure(
            event,
            400,
            error.message + " Start the connection again.",
          );
        }
        if (!isGoogleWorkspaceOAuthProvider(providerId)) throw error;
        return oauthFlowFailure(
          event,
          502,
          `${provider.label} could not complete the OAuth token exchange. Start the connection again.`,
        );
      }
      const personalGrant =
        isPersonalProviderOAuth(providerId) &&
        resolvePersonalGrant(provider, flow, tokens);
      if (personalGrant && personalGrant.missingRequired) {
        return oauthFlowFailure(
          event,
          400,
          "The provider did not grant the required OAuth scopes.",
        );
      }
      const identities = await resolveWorkspaceProviderIdentities(
        providerId,
        tokens,
      );
      if (!identities.length) {
        throw new Error(
          `${provider.label} OAuth did not return an accessible account.`,
        );
      }
      const targetAccountEmail = flow.targetAccountEmail?.toLowerCase();
      if (
        targetAccountEmail &&
        !identities.some(
          (identity) => identity.accountId.toLowerCase() === targetAccountEmail,
        )
      ) {
        return oauthFlowFailure(
          event,
          400,
          `Choose ${flow.targetAccountEmail} on Google's account screen to reconnect it.`,
        );
      }
      const existingConnections = await listWorkspaceConnections({
        provider: providerId,
        includeDisabled: true,
      });
      const googleGrant = sharesGoogleTokenRow(provider)
        ? resolveGoogleGrant(tokens, flow, provider)
        : null;
      let sigmaConnectionId: string | undefined;
      for (const identity of identities) {
        const accountId = scopedOAuthAccountId(
          providerId,
          session.email,
          isPersonalProviderOAuth(providerId)
            ? JSON.stringify([orgId, identity.accountId])
            : identity.accountId,
        );
        if (
          personalGrant &&
          flow.personalTarget &&
          flow.personalTarget.accountId !== accountId
        ) {
          return oauthErrorPage(
            `You selected a different ${provider.label} account. Your previous connection has not been changed.`,
            409,
            {
              backHref: personalConsentUrl(event, flow),
              backLabel: "Connect a different account",
            },
          );
        }
        const existing = existingConnections.find(
          (connection) =>
            (!flow.personalTarget ||
              connection.id === flow.personalTarget.connectionId) &&
            connection.accountId === accountId &&
            (flow.scope === "user"
              ? connection.allowedUsers.some(
                  (allowedUser) =>
                    allowedUser.toLowerCase() === session.email.toLowerCase(),
                )
              : flow.scope === "organization"
                ? connection.allowedUsers.length === 0 &&
                  (connection.allowedUserGroups?.length ?? 0) === 0
                : connection.allowedApps.some(
                    (allowedApp) =>
                      allowedApp.toLowerCase() === flow.appId.toLowerCase(),
                  )),
        );
        if (
          flow.personalTarget &&
          (!existing ||
            !ownsPersonalTarget(existing, providerId, session.email, orgId))
        )
          return oauthFlowFailure(
            event,
            403,
            "This account is unavailable for reconnection.",
          );
        const existingGrant =
          personalGrant && existing
            ? await getWorkspaceConnectionGrant(existing.id, flow.appId)
            : null;
        if (
          personalGrant &&
          existing &&
          !getWorkspaceConnectionAppAccess(
            existing,
            flow.appId,
            existingGrant ? [existingGrant] : [],
          ).available
        ) {
          return oauthFlowFailure(
            event,
            403,
            "Grant this app access before reconnecting this account.",
          );
        }
        // A plain connect can land on a shared account. Ask once for that
        // account's prior permissions before replacing its saved token.
        if (
          personalGrant &&
          existing &&
          !flow.personalTarget &&
          existing.scopes.some(
            (scope) =>
              provider.oauth.scopes.includes(scope) &&
              !personalGrant.held.includes(scope),
          )
        ) {
          return queryEchoSafeRedirect(
            event,
            redirectWithStagedCookies(
              event,
              personalConsentUrl(event, flow, existing.id),
            ),
          );
        }
        try {
          const previousTokens =
            googleGrant && !googleGrant.explicitScope
              ? await getOAuthTokens("google", accountId, session.email)
              : null;
          const tokenScope = googleGrant
            ? mergeWorkspaceOAuthValues(
                [...googleGrant.heldScopes],
                previousTokens ? tokenScopes(previousTokens, []) : [],
              ).join(" ")
            : undefined;
          await saveOAuthTokens(
            provider.oauth!.provider,
            accountId,
            googleGrant ? { ...tokens, scope: tokenScope } : tokens,
            session.email,
          );
        } catch (error) {
          const response = oauthAccountOwnershipFailure(
            event,
            error,
            flow.returnUrl ?? state.returnUrl,
            identity.label,
          );
          if (response) return response;
          throw error;
        }
        await setOAuthDisplayName(
          provider.oauth!.provider,
          accountId,
          identity.label,
        );
        const scopes =
          googleGrant?.scopes ??
          (personalGrant ? personalGrant.scopes : undefined) ??
          mergeWorkspaceOAuthValues(
            identity.scopes ?? [],
            tokenScopes(
              tokens,
              mergeWorkspaceOAuthValues(
                flow.requestedScopes ?? defaultAuthorizationScopes(provider),
                flow.optionalScopes ?? [],
              ),
            ),
          );
        const connectionConfig = {
          credentialMode: "oauth",
          ...(personalGrant ? { personalProviderOAuth: true } : {}),
          ...(googleGrant?.missingScopes.length
            ? { missingScopes: googleGrant.missingScopes }
            : {}),
          ...(providerId === "hubspot" ||
          providerId === "salesforce" ||
          providerId === "jira"
            ? { externalAccountId: identity.accountId }
            : {}),
          ...(identity.config ?? {}),
          workspaceConnectionScope: flow.scope,
          ...(providerId === "salesforce"
            ? {
                salesforceLoginUrl:
                  flow.salesforceLoginUrl ?? SALESFORCE_PRODUCTION_LOGIN_URL,
              }
            : {}),
        };
        // Only retain permissions that the new token still holds for this
        // exact account. Other apps' grants must not widen this app's grant.
        const accountScopes =
          personalGrant && existing
            ? mergeWorkspaceOAuthValues(
                scopes,
                personalGrant.held.filter(
                  (scope) =>
                    existing.scopes.includes(scope) &&
                    provider.oauth.scopes.includes(scope),
                ),
              )
            : scopes;
        const connection = await upsertWorkspaceConnection({
          ...(existing ? { id: existing.id } : {}),
          provider: providerId,
          label: `${provider.label}: ${identity.label}`,
          accountId,
          accountLabel: identity.label,
          status: googleGrant?.missingRequired ? "needs_reauth" : "connected",
          scopes: accountScopes,
          allowedApps:
            providerId === "sigma"
              ? preserveSigmaWorkspaceOAuthAppAccess(
                  existing?.allowedApps,
                  flow.appId,
                )
              : (existing?.allowedApps ??
                (flow.scope === "app" ? [flow.appId] : [])),
          allowedUsers:
            flow.scope === "user"
              ? [session.email]
              : (existing?.allowedUsers ?? []),
          config: connectionConfig,
          lastCheckedAt: new Date(),
          lastError: googleGrant?.missingScopes.length
            ? "Google granted only part of the requested access."
            : null,
        });
        if (providerId === "sigma") sigmaConnectionId = connection.id;
        await upsertWorkspaceConnectionGrant({
          connectionId: connection.id,
          appId: flow.appId,
          provider: providerId,
          scopes,
          config: { ...existingGrant?.config, ...connectionConfig },
          ...(existingGrant
            ? { credentialRefs: existingGrant.credentialRefs }
            : {}),
        });
        if (googleGrant?.explicitScope) {
          await dropGoogleScopesTokenLacks(
            connection.id,
            accountId,
            googleGrant.heldScopes,
          );
        }
        if (
          googleGrant?.explicitScope &&
          flow.scope === "user" &&
          isGoogleSuiteProviderId(providerId)
        ) {
          const reconciled = await reconcileGoogleSuiteConnections({
            accountId,
            accountLabel: identity.label,
            ownerEmail: session.email,
            heldScopes: googleGrant.heldScopes,
            exceptProviderId: providerId,
          });
          if (!reconciled.ok) {
            console.warn(
              "[agent-native][google-suite] sibling connections not recorded:",
              reconciled.error,
            );
          }
        }
      }
      if (googleGrant?.missingRequired) {
        if (flow.consentRetry) {
          return oauthFlowFailure(
            event,
            403,
            `Google did not grant the ${provider.label} access this app needs. Connect again and allow every permission Google lists.`,
          );
        }
        const accountEmail = identities[0]?.accountId;
        const retry = new URLSearchParams({
          appId: flow.appId,
          scope: flow.scope,
          consentRetry: "1",
        });
        if (flow.requestedScopes?.length) {
          retry.set("requestedScopes", flow.requestedScopes.join(" "));
        }
        if (flow.optionalScopes?.length) {
          retry.set("optionalScopes", flow.optionalScopes.join(" "));
        }
        if (flow.suiteProviders?.length) {
          retry.set("suite", flow.suiteProviders.join(","));
        }
        if (isTargetAccountEmail(accountEmail)) {
          retry.set("targetAccountEmail", accountEmail);
        }
        const retryReturn = flow.returnUrl ?? state.returnUrl;
        if (retryReturn) retry.set("return", retryReturn);
        return queryEchoSafeRedirect(
          event,
          redirectWithStagedCookies(
            event,
            getAppUrl(
              event,
              `${workspaceProviderOAuthPath(providerId, "start")}?${retry}`,
            ),
          ),
        );
      }
      const returnPath =
        flow.returnUrl ??
        state.returnUrl ??
        `/settings/integrations?connected=${encodeURIComponent(providerId)}`;
      const returnUrl = new URL(getAppUrl(event, returnPath));
      if (providerId === "sigma" && sigmaConnectionId) {
        returnUrl.searchParams.set("sigmaConnectionId", sigmaConnectionId);
      }
      return queryEchoSafeRedirect(
        event,
        redirectWithStagedCookies(event, returnUrl.href),
      );
    },
  );
}

export function buildWorkspaceProviderAuthorizationUrl(input: {
  provider: WorkspaceConnectionProvider;
  clientId: string;
  redirectUri: string;
  state: string;
  challenge: string;
  authorizationUrl?: string;
  loginHint?: string;
  includeGrantedScopes?: boolean;
  requestedScopes?: readonly string[];
  optionalScopes?: readonly string[];
  suiteScopes?: readonly string[];
  resource?: string;
}): string {
  const oauth = getWorkspaceConnectionOAuth(input.provider);
  if (!oauth) throw new Error("Provider does not support OAuth.");
  const requiredScopes =
    input.requestedScopes ?? defaultAuthorizationScopes(input.provider);
  const optionalScopes = input.optionalScopes ?? [];
  const requestedScopes = mergeWorkspaceOAuthValues(
    requiredScopes,
    optionalScopes,
  );
  if (
    (input.requestedScopes || input.optionalScopes) &&
    !isAllowedWorkspaceOAuthScopes(requestedScopes, oauth.scopes)
  ) {
    throw new Error("Requested OAuth scopes are invalid or unsupported.");
  }
  const suiteScopes = input.suiteScopes ?? [];
  if (
    suiteScopes.length > 0 &&
    (!isGoogleSuiteProviderId(input.provider.id) ||
      !isGoogleSuiteScopeSet(suiteScopes))
  ) {
    throw new Error(
      "Requested Google suite scopes are invalid or unsupported.",
    );
  }
  // The callback identifies the account through OIDC userinfo, even for an
  // API-only consent request.
  const scopes = isGoogleWorkspaceOAuthProvider(input.provider.id)
    ? [...new Set(["openid", "email", ...requestedScopes, ...suiteScopes])]
    : requestedScopes;
  const url = new URL(input.authorizationUrl ?? oauth.authorizationUrl);
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", input.state);
  if (
    input.provider.id === "figma" ||
    input.provider.id === "sentry" ||
    input.provider.id === "sigma"
  ) {
    url.searchParams.set("code_challenge", input.challenge);
    url.searchParams.set("code_challenge_method", "S256");
  }
  if (input.provider.id === "github") {
    url.searchParams.set("allow_signup", "true");
  }
  if (input.provider.id === "jira") {
    url.searchParams.set("audience", "api.atlassian.com");
    url.searchParams.set("prompt", "consent");
  }
  if (isGoogleWorkspaceOAuthProvider(input.provider.id)) {
    url.searchParams.set("access_type", "offline");
    url.searchParams.set(
      "include_granted_scopes",
      String(input.includeGrantedScopes ?? true),
    );
    url.searchParams.set("prompt", "consent select_account");
    if (input.loginHint) url.searchParams.set("login_hint", input.loginHint);
  }
  if (input.provider.id === "slack") {
    url.searchParams.set("user_scope", scopes.join(","));
  } else if (input.provider.id === "zoom") {
    const mandatory = mergeWorkspaceOAuthValues(
      ["user:read:user"],
      requiredScopes,
    );
    url.searchParams.set("scope", mandatory.join(" "));
    const optional = optionalScopes.filter(
      (scope) => !mandatory.includes(scope),
    );
    if (optional.length)
      url.searchParams.set("optional_scope", optional.join(" "));
  } else if (scopes.length) {
    url.searchParams.set("scope", scopes.join(" "));
  }
  if (input.resource) url.searchParams.set("resource", input.resource);
  if (input.provider.id === "notion") url.searchParams.set("owner", "user");
  return url.href;
}

class OAuthTokenExchangeError extends Error {
  readonly isClientError: boolean;

  constructor(providerLabel: string, status: number, providerError: unknown) {
    super(`${providerLabel} OAuth token exchange failed (${status}).`);
    this.isClientError =
      providerError === "invalid_client" || (status >= 400 && status < 500);
  }
}

export async function exchangeWorkspaceProviderOAuthCode(input: {
  providerId: GenericWorkspaceOAuthProvider;
  provider: WorkspaceConnectionProvider;
  clientId: string;
  clientSecret: string;
  code: string;
  verifier: string;
  redirectUri: string;
  tokenUrl?: string;
  sigma?: {
    apiBaseUrl: string;
    tokenUrl: string;
    tokenEndpointAuthMethod:
      | "none"
      | "client_secret_basic"
      | "client_secret_post";
  };
}): Promise<Record<string, unknown>> {
  const tokenUrl =
    input.tokenUrl ?? getWorkspaceConnectionOAuth(input.provider)?.tokenUrl;
  if (!tokenUrl) throw new Error("Provider does not support OAuth.");
  const authorization = `Basic ${Buffer.from(`${input.clientId}:${input.clientSecret}`).toString("base64")}`;
  if (input.providerId === "sigma" && input.sigma) {
    const fields = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: input.clientId,
      code: input.code,
      code_verifier: input.verifier,
      redirect_uri: input.redirectUri,
    });
    const headers: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    };
    if (input.sigma.tokenEndpointAuthMethod === "client_secret_basic") {
      headers.Authorization = authorization;
    } else if (input.sigma.tokenEndpointAuthMethod === "client_secret_post") {
      fields.set("client_secret", input.clientSecret);
    }
    const { response, body } = await fetchBoundedProviderJson(
      input.sigma.tokenUrl,
      { method: "POST", headers, body: fields, redirect: "error" },
      input.provider.label,
    );
    const accessToken = text(body.access_token);
    const refreshToken = text(body.refresh_token);
    const expiresIn = Number(body.expires_in);
    if (
      !response.ok ||
      !accessToken ||
      !refreshToken ||
      !Number.isFinite(expiresIn) ||
      expiresIn <= 0
    ) {
      throw new OAuthTokenExchangeError(
        input.provider.label,
        response.status,
        body.error,
      );
    }
    return {
      ...body,
      sigma_api_base_url: input.sigma.apiBaseUrl,
      sigma_token_url: input.sigma.tokenUrl,
      sigma_client_id: input.clientId,
      ...(input.clientSecret
        ? { sigma_client_secret: input.clientSecret }
        : {}),
      sigma_token_endpoint_auth_method: input.sigma.tokenEndpointAuthMethod,
      ...(Number.isFinite(expiresIn) && expiresIn > 0
        ? { expiry_date: Date.now() + expiresIn * 1_000 }
        : {}),
    };
  }
  if (input.providerId === "github") {
    const { response, body } = await fetchBoundedProviderJson(
      tokenUrl,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: input.clientId,
          client_secret: input.clientSecret,
          code: input.code,
          redirect_uri: input.redirectUri,
        }),
      },
      input.provider.label,
    );
    const accessToken = text(body.access_token);
    if (!response.ok || !accessToken) {
      throw new OAuthTokenExchangeError(
        input.provider.label,
        response.status,
        body.error,
      );
    }
    return {
      ...body,
      ...(Number.isFinite(Number(body.expires_in)) &&
      Number(body.expires_in) > 0
        ? { expiry_date: Date.now() + Number(body.expires_in) * 1_000 }
        : {}),
    };
  }
  if (input.providerId === "hubspot") {
    const { response, body } = await fetchBoundedProviderJson(
      tokenUrl,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: input.clientId,
          client_secret: input.clientSecret,
          code: input.code,
          redirect_uri: input.redirectUri,
        }),
      },
      input.provider.label,
    );
    const accessToken = text(body.access_token);
    if (!response.ok || !accessToken) {
      throw new OAuthTokenExchangeError(
        input.provider.label,
        response.status,
        body.error,
      );
    }
    return {
      ...body,
      ...(Number.isFinite(Number(body.expires_in)) &&
      Number(body.expires_in) > 0
        ? { expiry_date: Date.now() + Number(body.expires_in) * 1_000 }
        : {}),
    };
  }
  if (input.providerId === "salesforce") {
    const { response, body } = await fetchBoundedProviderJson(
      tokenUrl,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: input.clientId,
          client_secret: input.clientSecret,
          code: input.code,
          redirect_uri: input.redirectUri,
        }),
      },
      input.provider.label,
    );
    const accessToken = text(body.access_token);
    if (!response.ok || !accessToken) {
      throw new OAuthTokenExchangeError(
        input.provider.label,
        response.status,
        body.error,
      );
    }
    const expiresIn = Number(body.expires_in);
    return {
      ...body,
      ...(Number.isFinite(expiresIn) && expiresIn > 0
        ? { expiry_date: Date.now() + expiresIn * 1_000 }
        : {}),
    };
  }
  if (input.providerId === "jira") {
    const { response, body } = await fetchBoundedProviderJsonValue(
      tokenUrl,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "authorization_code",
          client_id: input.clientId,
          client_secret: input.clientSecret,
          code: input.code,
          redirect_uri: input.redirectUri,
        }),
      },
      input.provider.label,
    );
    const tokenBody = record(body) ?? {};
    const accessToken = text(tokenBody.access_token);
    if (!response.ok || !accessToken) {
      throw new OAuthTokenExchangeError(
        input.provider.label,
        response.status,
        tokenBody.error,
      );
    }
    const expiresIn = Number(tokenBody.expires_in);
    return {
      ...tokenBody,
      ...(Number.isFinite(expiresIn) && expiresIn > 0
        ? { expiry_date: Date.now() + expiresIn * 1_000 }
        : {}),
    };
  }
  if (input.providerId === "slack" || input.providerId === "zoom") {
    const slack = input.providerId === "slack";
    const { response, body } = await fetchBoundedProviderJson(
      tokenUrl,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          ...(slack ? {} : { Authorization: authorization }),
        },
        redirect: "error",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: input.code,
          redirect_uri: input.redirectUri,
          ...(slack
            ? { client_id: input.clientId, client_secret: input.clientSecret }
            : {}),
        }),
      },
      input.provider.label,
    );
    const grant = slack ? record(body.authed_user) : body;
    const expiresIn = Number(grant?.expires_in);
    const hasExpiry = Number.isFinite(expiresIn) && expiresIn > 0;
    const rotating =
      !slack ||
      grant?.expires_in !== undefined ||
      grant?.refresh_token !== undefined;
    if (
      !response.ok ||
      (slack && (body.ok !== true || grant?.token_type !== "user")) ||
      !text(grant?.access_token) ||
      (rotating && (!hasExpiry || !text(grant?.refresh_token)))
    ) {
      throw new OAuthTokenExchangeError(
        input.provider.label,
        response.status,
        body.error,
      );
    }
    return {
      access_token: grant?.access_token,
      refresh_token: grant?.refresh_token,
      token_type: grant?.token_type,
      scope: grant?.scope,
      personalProviderOAuth: true,
      ...(hasExpiry ? { expiry_date: Date.now() + expiresIn * 1_000 } : {}),
      ...(slack
        ? {
            slackUserId: grant?.id,
            slackWorkspaceId:
              record(body.team)?.id ?? record(body.enterprise)?.id,
            slackWorkspaceName:
              record(body.team)?.name ?? record(body.enterprise)?.name,
          }
        : {}),
    };
  }
  const fields = {
    grant_type: "authorization_code",
    code: input.code,
    redirect_uri: input.redirectUri,
    ...(input.providerId === "figma" || input.providerId === "sentry"
      ? { code_verifier: input.verifier }
      : {}),
    ...(input.providerId === "sentry"
      ? { client_id: input.clientId, client_secret: input.clientSecret }
      : {}),
    ...(isGoogleWorkspaceOAuthProvider(input.providerId)
      ? { client_id: input.clientId, client_secret: input.clientSecret }
      : {}),
  };
  const { response, body } = await fetchBoundedProviderJson(
    tokenUrl,
    {
      method: "POST",
      headers:
        input.providerId === "notion"
          ? {
              Authorization: authorization,
              Accept: "application/json",
              "Content-Type": "application/json",
            }
          : input.providerId === "figma"
            ? {
                Authorization: authorization,
                "Content-Type": "application/x-www-form-urlencoded",
              }
            : { "Content-Type": "application/x-www-form-urlencoded" },
      body:
        input.providerId === "notion"
          ? JSON.stringify(fields)
          : new URLSearchParams(fields),
    },
    input.provider.label,
  );
  const accessToken = text(body.access_token);
  if (!response.ok || !accessToken) {
    throw new OAuthTokenExchangeError(
      input.provider.label,
      response.status,
      body.error,
    );
  }
  const expiresIn = Number(body.expires_in);
  return {
    ...body,
    ...(Number.isFinite(expiresIn) && expiresIn > 0
      ? { expiry_date: Date.now() + expiresIn * 1_000 }
      : {}),
  };
}

export async function resolveWorkspaceProviderIdentity(
  providerId: GenericWorkspaceOAuthProvider,
  tokens: Record<string, unknown>,
): Promise<WorkspaceProviderIdentity> {
  const [identity] = await resolveWorkspaceProviderIdentities(
    providerId,
    tokens,
  );
  if (!identity) {
    throw new Error(
      `${providerId} OAuth response did not identify an account.`,
    );
  }
  return identity;
}

export async function resolveWorkspaceProviderIdentities(
  providerId: GenericWorkspaceOAuthProvider,
  tokens: Record<string, unknown>,
): Promise<WorkspaceProviderIdentity[]> {
  if (providerId === "jira") {
    const accessToken = text(tokens.access_token);
    if (!accessToken) {
      throw new Error("Jira OAuth response did not include an access token.");
    }
    const { response, body } = await fetchBoundedProviderJsonValue(
      "https://api.atlassian.com/oauth/token/accessible-resources",
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      },
      "Jira",
    );
    if (!response.ok || !Array.isArray(body)) {
      throw new Error("Jira OAuth response did not identify accessible sites.");
    }
    return body.flatMap((resource) => {
      const entry = record(resource);
      const cloudId = text(entry?.id);
      const siteUrl = text(entry?.url);
      if (!cloudId || !siteUrl) return [];
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(siteUrl);
      } catch {
        return [];
      }
      if (
        parsedUrl.protocol !== "https:" ||
        !parsedUrl.hostname.endsWith(".atlassian.net")
      ) {
        return [];
      }
      const scopes = Array.isArray(entry?.scopes)
        ? entry.scopes.filter(
            (scope): scope is string => typeof scope === "string",
          )
        : undefined;
      return [
        {
          accountId: cloudId,
          label: text(entry?.name) ?? parsedUrl.hostname,
          ...(scopes?.length ? { scopes } : {}),
          config: {
            atlassianCloudId: cloudId,
            atlassianApiBaseUrl: `https://api.atlassian.com/ex/jira/${encodeURIComponent(cloudId)}`,
            siteUrl: parsedUrl.origin,
          },
        },
      ];
    });
  }
  return [await resolveWorkspaceProviderIdentitySingle(providerId, tokens)];
}

type WorkspaceProviderIdentity = {
  accountId: string;
  label: string;
  scopes?: string[];
  config?: Record<string, unknown>;
};

async function resolveWorkspaceProviderIdentitySingle(
  providerId: GenericWorkspaceOAuthProvider,
  tokens: Record<string, unknown>,
): Promise<WorkspaceProviderIdentity> {
  if (providerId === "slack") {
    const user = text(tokens.slackUserId);
    const workspace = text(tokens.slackWorkspaceId);
    if (!user || !workspace)
      throw new Error("Slack OAuth did not identify the user and workspace.");
    return {
      accountId: JSON.stringify([workspace, user]),
      label: text(tokens.slackWorkspaceName) ?? "Slack workspace",
    };
  }
  if (providerId === "zoom") {
    const accessToken = text(tokens.access_token);
    if (!accessToken)
      throw new Error("Zoom OAuth response did not include an access token.");
    const { response, body } = await fetchBoundedProviderJson(
      "https://api.zoom.us/v2/users/me",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        redirect: "error",
      },
      "Zoom",
    );
    const accountId = text(body.id);
    if (!response.ok || !accountId)
      throw new Error("Zoom OAuth did not identify the connected user.");
    return { accountId, label: text(body.display_name) ?? "Zoom account" };
  }
  if (providerId === "notion") {
    const owner = record(tokens.owner);
    const user = record(owner?.user);
    const person = record(user?.person);
    const accountId =
      text(user?.id) ??
      text(person?.email) ??
      text(tokens.workspace_id) ??
      text(tokens.bot_id);
    if (!accountId)
      throw new Error(
        "Notion OAuth response did not identify the connected user.",
      );
    return {
      accountId,
      label:
        text(person?.email) ??
        text(tokens.workspace_name) ??
        "Notion workspace",
    };
  }
  if (providerId === "github") {
    const accessToken = text(tokens.access_token)!;
    const { response, body: user } = await fetchBoundedProviderJson(
      "https://api.github.com/user",
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${accessToken}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
      },
      "GitHub",
    );
    const accountId = text(user.login) ?? text(user.id);
    if (!response.ok || !accountId) {
      throw new Error(
        "GitHub OAuth response did not identify the connected user.",
      );
    }
    return {
      accountId,
      label: text(user.name) ?? text(user.login) ?? "GitHub account",
    };
  }
  if (providerId === "hubspot") {
    const accessToken = text(tokens.access_token)!;
    const { response, body } = await fetchBoundedProviderJson(
      `https://api.hubapi.com/oauth/v1/access-tokens/${encodeURIComponent(accessToken)}`,
      { headers: { Accept: "application/json" } },
      "HubSpot",
    );
    const accountId = scalarText(body.hub_id) ?? scalarText(body.user_id);
    if (!response.ok || !accountId) {
      throw new Error(
        "HubSpot OAuth response did not identify the connected portal.",
      );
    }
    return {
      accountId,
      label: text(body.hub_domain) ?? `HubSpot portal ${accountId}`,
    };
  }
  if (providerId === "salesforce") {
    const instanceUrl = normalizeSalesforceInstanceUrl(
      text(tokens.instance_url),
    );
    const identity = parseSalesforceIdentityUrl(text(tokens.id));
    if (!instanceUrl || !identity) {
      throw new Error(
        "Salesforce OAuth response did not identify the connected organization.",
      );
    }
    return {
      accountId: identity.organizationId,
      label: instanceUrl.hostname,
      config: {
        salesforceInstanceUrl: instanceUrl.origin,
        salesforceIdentityUrl: identity.url.href,
        salesforceOrganizationId: identity.organizationId,
      },
    };
  }
  if (providerId === "sigma") {
    const accessToken = text(tokens.access_token);
    const apiBaseUrl = normalizeSigmaApiBaseUrl(
      text(tokens.sigma_api_base_url) ?? "",
    );
    if (!accessToken || !apiBaseUrl) {
      throw new Error("Sigma OAuth response did not identify an account.");
    }
    const { response, body } = await fetchBoundedProviderJson(
      `${apiBaseUrl}/v2/whoami`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        redirect: "error",
      },
      "Sigma",
    );
    const userId = scalarText(body.userId);
    const organizationId = scalarText(body.organizationId);
    if (!response.ok || !userId || !organizationId) {
      throw new Error(
        "Sigma OAuth response did not identify the connected user.",
      );
    }
    const label = text(body.email) ?? text(body.name) ?? `Sigma user ${userId}`;
    return {
      accountId: `${organizationId}:${userId}`,
      label,
      config: { sigmaBaseUrl: apiBaseUrl },
    };
  }
  if (providerId === "sentry") {
    const accessToken = text(tokens.access_token)!;
    const { response, body: user } = await fetchBoundedProviderJson(
      "https://sentry.io/api/0/users/me/",
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      },
      "Sentry",
    );
    const accountId = text(user.id);
    if (!response.ok || !accountId) {
      throw new Error(
        "Sentry OAuth response did not identify the connected account.",
      );
    }
    return {
      accountId,
      label: text(user?.email) ?? text(user?.name) ?? "Sentry account",
    };
  }
  if (isGoogleWorkspaceOAuthProvider(providerId)) {
    const accessToken = text(tokens.access_token)!;
    const { response, body } = await fetchBoundedProviderJson(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers: { Authorization: `Bearer ${accessToken}` } },
      "Google Workspace",
    );
    const accountId = text(body.email) ?? text(body.sub);
    if (!response.ok || !accountId) {
      throw new Error(
        "Google OAuth response did not identify the connected account.",
      );
    }
    return {
      accountId,
      label: text(body.email) ?? text(body.name) ?? "Google account",
    };
  }
  const accessToken = text(tokens.access_token)!;
  const { response, body: me } = await fetchBoundedProviderJson(
    "https://api.figma.com/v1/me",
    { headers: { Authorization: `Bearer ${accessToken}` } },
    "Figma",
  );
  const accountId = text(me.id) ?? text(me.email) ?? text(tokens.user_id);
  if (!response.ok || !accountId) {
    throw new Error(
      "Figma OAuth response did not identify the connected user.",
    );
  }
  return {
    accountId,
    label: text(me.email) ?? text(me.handle) ?? "Figma account",
  };
}

function requiredProvider(
  providerId: GenericWorkspaceOAuthProvider,
): WorkspaceConnectionProvider & {
  oauth: NonNullable<WorkspaceConnectionProvider["oauth"]>;
} {
  const provider = getWorkspaceConnectionProvider(providerId);
  const oauth = getWorkspaceConnectionOAuth(provider);
  if (!provider || !oauth)
    throw new Error(`${providerId} OAuth is not configured.`);
  return { ...provider, oauth };
}

function readStoredFlow(
  event: H3Event,
  provider: GenericWorkspaceOAuthProvider,
  flowId: string,
): {
  flow: WorkspaceProviderOAuthFlow | null;
  reason: string;
  cookieName: string;
} {
  const scopedCookieName = flowCookieName(provider, flowId);
  const scopedEncrypted = getCookie(event, scopedCookieName);
  const legacyCookieName = legacyFlowCookieName(provider);
  const encrypted = scopedEncrypted ?? getCookie(event, legacyCookieName);
  const cookieName = scopedEncrypted ? scopedCookieName : legacyCookieName;
  if (!encrypted) return { flow: null, reason: "is missing", cookieName };
  let decrypted: string;
  try {
    decrypted = decryptSecretValue(encrypted);
  } catch {
    return { flow: null, reason: "could not be decrypted", cookieName };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(decrypted);
  } catch {
    return { flow: null, reason: "is malformed", cookieName };
  }
  const parsedRecord = record(parsed);
  if (parsedRecord && !isWorkspaceProviderOAuthScope(parsedRecord.scope)) {
    return { flow: null, reason: "has an invalid scope", cookieName };
  }
  if (parsedRecord?.requestedScopes !== undefined) {
    const providerConfig =
      typeof parsedRecord.provider === "string" &&
      SUPPORTED_PROVIDERS.has(
        parsedRecord.provider as GenericWorkspaceOAuthProvider,
      )
        ? getWorkspaceConnectionProvider(
            parsedRecord.provider as GenericWorkspaceOAuthProvider,
          )
        : undefined;
    const oauth = getWorkspaceConnectionOAuth(providerConfig);
    if (
      !Array.isArray(parsedRecord.requestedScopes) ||
      !oauth ||
      !isAllowedWorkspaceOAuthScopes(parsedRecord.requestedScopes, oauth.scopes)
    ) {
      return {
        flow: null,
        reason: "has invalid requested scopes",
        cookieName,
      };
    }
  }
  return isWorkspaceProviderOAuthFlow(parsed)
    ? { flow: parsed, reason: "is valid", cookieName }
    : { flow: null, reason: "is malformed", cookieName };
}

export function workspaceProviderOAuthFlowInvalidReason(input: {
  flow: WorkspaceProviderOAuthFlow;
  state: OAuthStatePayload;
  provider: GenericWorkspaceOAuthProvider;
  sessionEmail: string;
  sessionOrgId?: string;
  now?: number;
}): string | undefined {
  if (!Number.isFinite(input.flow.expiresAt)) {
    return "flow expiry is invalid";
  }
  if (input.flow.expiresAt < (input.now ?? Date.now())) return "flow expired";
  if (input.flow.provider !== input.provider) return "provider mismatch";
  if (!input.state.flowId) {
    return "state is missing, malformed, or has an invalid signature";
  }
  if (input.state.flowId !== input.flow.flowId) {
    return "state does not match the OAuth flow";
  }
  if (input.state.redirectUri !== input.flow.redirectUri) {
    return "redirect URI mismatch";
  }
  if (input.state.owner !== input.flow.owner) return "state owner mismatch";
  if (input.state.scope !== input.flow.scope) return "state scope mismatch";
  if (
    input.state.provider !== undefined &&
    input.state.provider !== input.provider
  ) {
    return "state provider mismatch";
  }
  if (input.sessionEmail !== input.flow.owner) return "session owner mismatch";
  if (input.state.orgId !== input.flow.orgId) {
    return "state organization mismatch";
  }
  if (input.sessionOrgId !== input.flow.orgId) {
    return "session organization mismatch";
  }
  if (input.state.app !== input.flow.appId) return "state app mismatch";
  return undefined;
}

export function isWorkspaceProviderOAuthFlowValid(input: {
  flow: WorkspaceProviderOAuthFlow;
  state: OAuthStatePayload;
  provider: GenericWorkspaceOAuthProvider;
  sessionEmail: string;
  sessionOrgId?: string;
  now?: number;
}): boolean {
  return workspaceProviderOAuthFlowInvalidReason(input) === undefined;
}

export function canConnectWorkspaceProviderOAuth(
  orgId: string | null | undefined,
  role: string | null | undefined,
): boolean {
  return Boolean(orgId) && (role === "owner" || role === "admin");
}

export function scopedOAuthAccountId(
  provider: GenericWorkspaceOAuthProvider,
  owner: string,
  accountId: string,
): string {
  if (!OWNER_SCOPED_ACCOUNTS[provider]) return accountId;
  const ownerKey = crypto
    .createHash("sha256")
    .update(`${provider}:${owner.trim().toLowerCase()}`)
    .digest("hex")
    .slice(0, 24);
  return `${accountId}::${ownerKey}`;
}

function isSigmaOAuthEndpoint(
  value: unknown,
  apiBaseUrl: unknown,
): value is string {
  if (typeof value !== "string" || !isSigmaApiBaseUrl(apiBaseUrl)) return false;
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    url.origin === apiBaseUrl &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash
  );
}

interface SigmaOAuthMetadata {
  authorizationUrl: string;
  tokenUrl: string;
  registrationUrl: string;
}

interface SigmaOAuthClientRegistration {
  clientId: string;
  clientSecret?: string;
  tokenEndpointAuthMethod:
    | "none"
    | "client_secret_basic"
    | "client_secret_post";
  expiresAt?: number;
}

async function discoverSigmaOAuthMetadata(
  apiBaseUrl: string,
): Promise<SigmaOAuthMetadata> {
  const baseUrl = normalizeSigmaApiBaseUrl(apiBaseUrl);
  if (!baseUrl) throw new Error("Choose a supported Sigma API region.");
  const { response, body } = await fetchBoundedProviderJson(
    `${baseUrl}/.well-known/oauth-authorization-server`,
    { headers: { Accept: "application/json" } },
    "Sigma",
  );
  if (!response.ok) {
    throw new Error(`Sigma OAuth discovery failed (${response.status}).`);
  }
  const origin = new URL(baseUrl).origin;
  const endpoint = (value: unknown): string | null => {
    if (typeof value !== "string" || !URL.canParse(value)) return null;
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.origin === origin &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
      ? url.href
      : null;
  };
  const issuer = endpoint(body.issuer);
  const authorizationUrl = endpoint(body.authorization_endpoint);
  const tokenUrl = endpoint(body.token_endpoint);
  const registrationUrl = endpoint(body.registration_endpoint);
  if (
    !issuer ||
    new URL(issuer).pathname.replace(/\/$/, "") !== "" ||
    !authorizationUrl ||
    !tokenUrl ||
    !registrationUrl ||
    !Array.isArray(body.code_challenge_methods_supported) ||
    !body.code_challenge_methods_supported.includes("S256") ||
    !Array.isArray(body.grant_types_supported) ||
    !body.grant_types_supported.includes("authorization_code") ||
    !body.grant_types_supported.includes("refresh_token") ||
    !Array.isArray(body.response_types_supported) ||
    !body.response_types_supported.includes("code") ||
    !Array.isArray(body.scopes_supported) ||
    !body.scopes_supported.includes("api:access") ||
    !Array.isArray(body.token_endpoint_auth_methods_supported) ||
    !body.token_endpoint_auth_methods_supported.includes("none")
  ) {
    throw new Error("Sigma's OAuth server metadata is incomplete or invalid.");
  }
  return { authorizationUrl, tokenUrl, registrationUrl };
}

const sigmaRegistrationPromises = new Map<
  string,
  Promise<SigmaOAuthClientRegistration>
>();

async function loadOrCreateSigmaOAuthClient(input: {
  owner: string;
  appId: string;
  redirectUri: string;
  apiBaseUrl: string;
  registrationUrl: string;
}): Promise<SigmaOAuthClientRegistration> {
  const registrationUrl = isSigmaOAuthEndpoint(
    input.registrationUrl,
    input.apiBaseUrl,
  )
    ? input.registrationUrl
    : null;
  if (!registrationUrl)
    throw new Error("Sigma OAuth registration URL is invalid.");
  const key = crypto
    .createHash("sha256")
    .update(
      `${input.owner.trim().toLowerCase()}:${input.apiBaseUrl}:${input.redirectUri}`,
    )
    .digest("hex");
  const pending = sigmaRegistrationPromises.get(key);
  if (pending) return pending;
  const registration = (async () => {
    const dbExec = getDbExec();
    if (!dbExec.transaction) {
      throw new Error(
        "Sigma OAuth client registration requires database transaction support.",
      );
    }
    return dbExec.transaction(async (tx) =>
      withDbExec(tx, async () => {
        await tx.execute({
          sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
          args: [
            `sigma-oauth-client-registrations:${input.owner.trim().toLowerCase()}`,
          ],
        });
        const ref = {
          key: SIGMA_OAUTH_CLIENTS_SECRET,
          scope: "user" as const,
          scopeId: input.owner,
        };
        const [secret, secretMeta] = await Promise.all([
          readAppSecret(ref),
          readAppSecretMeta(ref),
        ]);
        let registrations: Record<string, unknown> = {};
        let cacheNeedsRepair = false;
        if (secretMeta && !secret) {
          // Unreadable registrations cannot be recovered from this blob, so
          // rebuild it only after Sigma accepts a new registration.
          cacheNeedsRepair = true;
        } else if (secret) {
          let parsed: unknown;
          try {
            parsed = JSON.parse(secret.value);
          } catch {
            cacheNeedsRepair = true;
          }
          if (
            !cacheNeedsRepair &&
            (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
          ) {
            cacheNeedsRepair = true;
          }
          if (!cacheNeedsRepair) {
            registrations = parsed as Record<string, unknown>;
          }
        }
        const existingValue = cacheNeedsRepair ? undefined : registrations[key];
        const existing = parseSigmaOAuthClientRegistration(existingValue);
        if (
          existing &&
          (!existing.expiresAt || existing.expiresAt > Date.now())
        ) {
          return existing;
        }
        const { response, body } = await fetchBoundedProviderJson(
          registrationUrl,
          {
            method: "POST",
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
            },
            redirect: "error",
            body: JSON.stringify({
              client_name: `Agent-Native ${input.appId}`,
              redirect_uris: [input.redirectUri],
              grant_types: ["authorization_code", "refresh_token"],
              response_types: ["code"],
              token_endpoint_auth_method: "none",
              scope: "api:access",
            }),
          },
          "Sigma",
        );
        const created = parseSigmaOAuthClientRegistration(body);
        if (!response.ok || !created) {
          throw new Error(
            `Sigma OAuth client registration failed (${response.status}).`,
          );
        }
        await writeAppSecret({
          key: SIGMA_OAUTH_CLIENTS_SECRET,
          value: JSON.stringify({
            ...(cacheNeedsRepair ? {} : registrations),
            [key]: created,
          }),
          scope: "user",
          scopeId: input.owner,
          description:
            "Sigma OAuth client registration for Analytics connections.",
        });
        return created;
      }),
    );
  })();
  sigmaRegistrationPromises.set(key, registration);
  try {
    return await registration;
  } finally {
    sigmaRegistrationPromises.delete(key);
  }
}

function parseSigmaOAuthClientRegistration(
  value: unknown,
): SigmaOAuthClientRegistration | null {
  const entry = record(value);
  const clientId = text(entry?.clientId) ?? text(entry?.client_id);
  const clientSecret = text(entry?.clientSecret) ?? text(entry?.client_secret);
  const authMethod =
    text(entry?.tokenEndpointAuthMethod) ??
    text(entry?.token_endpoint_auth_method) ??
    (clientSecret ? "client_secret_basic" : "none");
  if (
    !clientId ||
    (authMethod !== "none" &&
      authMethod !== "client_secret_basic" &&
      authMethod !== "client_secret_post") ||
    (authMethod !== "none" && !clientSecret)
  ) {
    return null;
  }
  const expiryValue = Number(
    entry?.expiresAt ?? entry?.client_secret_expires_at,
  );
  const expiry =
    Number.isFinite(expiryValue) && expiryValue > 0 && expiryValue < 1e12
      ? expiryValue * 1_000
      : expiryValue;
  return {
    clientId,
    ...(clientSecret ? { clientSecret } : {}),
    tokenEndpointAuthMethod: authMethod,
    ...(Number.isFinite(expiry) && expiry > 0 ? { expiresAt: expiry } : {}),
  };
}

async function fetchBoundedProviderJson(
  url: string,
  init: RequestInit,
  providerLabel: string,
): Promise<{ response: Response; body: Record<string, unknown> }> {
  const { response, body } = await fetchBoundedProviderJsonValue(
    url,
    init,
    providerLabel,
  );
  return { response, body: record(body) ?? {} };
}

async function fetchBoundedProviderJsonValue(
  url: string,
  init: RequestInit,
  providerLabel: string,
): Promise<{ response: Response; body: unknown }> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(PROVIDER_REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new Error(`${providerLabel} OAuth request failed.`);
  }
  const declaredLength = Number(response.headers.get("content-length"));
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > PROVIDER_RESPONSE_MAX_BYTES
  ) {
    throw new Error(`${providerLabel} OAuth response exceeded the size limit.`);
  }
  if (!response.body) return { response, body: {} };
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > PROVIDER_RESPONSE_MAX_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(chunk.value);
    }
  } catch {
    throw new Error(`${providerLabel} OAuth request failed.`);
  }
  if (length > PROVIDER_RESPONSE_MAX_BYTES) {
    throw new Error(`${providerLabel} OAuth response exceeded the size limit.`);
  }
  try {
    const json = Buffer.concat(chunks).toString("utf8");
    const body = JSON.parse(json) as unknown;
    return { response, body };
  } catch {
    return { response, body: {} };
  }
}

export function tokenScopes(
  tokens: Record<string, unknown>,
  fallback: readonly string[],
): string[] {
  const scope = text(tokens.scope);
  if (scope) return scope.split(/[ ,]+/).filter(Boolean);
  // HubSpot's token endpoint returns the granted scopes as a `scopes` array.
  if (Array.isArray(tokens.scopes)) {
    const scopes = tokens.scopes.filter(
      (value): value is string => typeof value === "string" && value !== "",
    );
    if (scopes.length) return scopes;
  }
  return [...fallback];
}

function isPersonalProviderOAuth(
  provider: string,
): provider is "slack" | "zoom" {
  return provider === "slack" || provider === "zoom";
}

function defaultAuthorizationScopes(provider: WorkspaceConnectionProvider) {
  if (provider.id === "slack") return SLACK_PUBLIC_HISTORY_OAUTH_SCOPES;
  const scopes = provider.oauth?.scopes ?? [];
  // Recording integrations must not request meeting creation by default.
  if (provider.id === "zoom")
    return scopes.filter((scope) => scope !== "meeting:write:meeting");
  return provider.id === "bigquery"
    ? (provider.oauth?.requiredScopes ?? scopes)
    : scopes;
}

function ownsPersonalTarget(
  account: Awaited<ReturnType<typeof listWorkspaceConnections>>[number],
  provider: string,
  email: string,
  orgId: string,
) {
  return (
    account.provider === provider &&
    account.orgId === orgId &&
    account.status !== "disabled" &&
    account.config.personalProviderOAuth === true &&
    account.config.workspaceConnectionScope === "user" &&
    account.ownerEmail.toLowerCase() === email.toLowerCase() &&
    account.allowedUsers.some(
      (user) => user.toLowerCase() === email.toLowerCase(),
    )
  );
}

function personalConsentUrl(
  event: H3Event,
  flow: WorkspaceProviderOAuthFlow,
  targetConnectionId?: string,
) {
  const params = new URLSearchParams({ appId: flow.appId, scope: "user" });
  if (targetConnectionId) params.set("targetConnectionId", targetConnectionId);
  if (flow.requestedScopes?.length)
    params.set("requestedScopes", flow.requestedScopes.join(" "));
  if (flow.optionalScopes?.length)
    params.set("optionalScopes", flow.optionalScopes.join(" "));
  if (flow.returnUrl) params.set("return", flow.returnUrl);
  return getAppUrl(
    event,
    `${workspaceProviderOAuthPath(flow.provider, "start")}?${params}`,
  );
}

function resolvePersonalGrant(
  provider: ReturnType<typeof requiredProvider>,
  flow: WorkspaceProviderOAuthFlow,
  tokens: Record<string, unknown>,
) {
  const required = mergeWorkspaceOAuthValues(
    provider.id === "zoom" ? ["user:read:user"] : [],
    flow.requestedScopes ?? defaultAuthorizationScopes(provider),
  );
  const held = tokenScopes(tokens, []);
  const allowed = mergeWorkspaceOAuthValues(
    required,
    flow.optionalScopes ?? [],
  );
  return {
    held,
    scopes: held.filter((scope) => allowed.includes(scope)),
    missingRequired: required.some((scope) => !held.includes(scope)),
  };
}

function sharesGoogleTokenRow(provider: WorkspaceConnectionProvider): boolean {
  return provider.oauth?.provider === "google";
}

async function resolveGoogleSuiteRequest(input: {
  provider: WorkspaceConnectionProvider;
  requestedSuite: GoogleSuiteProviderId[] | undefined;
  scope: WorkspaceProviderOAuthScope;
  email: string;
  orgId: string;
}): Promise<GoogleSuiteProviderId[] | undefined> {
  const { provider } = input;
  if (!isGoogleSuiteProviderId(provider.id) || input.scope !== "user") {
    return undefined;
  }
  if (input.requestedSuite) {
    return mergeWorkspaceOAuthValues(
      [provider.id],
      input.requestedSuite,
    ) as GoogleSuiteProviderId[];
  }
  const inDefaultSuite = (
    GOOGLE_SUITE_DEFAULT_PROVIDER_IDS as readonly string[]
  ).includes(provider.id);
  if (!inDefaultSuite) return undefined;
  registerLabs([GOOGLE_SUITE_LAB]);
  const enabled = await getUserLabEnabled(input.email, GOOGLE_SUITE_LAB, {
    orgId: input.orgId,
  });
  return enabled ? [...GOOGLE_SUITE_DEFAULT_PROVIDER_IDS] : undefined;
}

/**
 * Gmail, Calendar and every other `google` connection for an account share one
 * token row, so each connect must return the account's whole grant
 * (include_granted_scopes) or it takes access away from the others. A connection
 * then records only the scopes its own flow wants, read from Google's token
 * response: the row holds the whole grant, and an app's scope check must not see
 * another connection's scopes.
 */
function resolveGoogleGrant(
  tokens: Record<string, unknown>,
  flow: WorkspaceProviderOAuthFlow,
  provider: ReturnType<typeof requiredProvider>,
) {
  const requested =
    flow.requestedScopes ?? defaultAuthorizationScopes(provider);
  const optional = flow.optionalScopes ?? [];
  if (tokens.scope !== undefined && typeof tokens.scope !== "string") {
    throw new Error("Google returned an invalid OAuth scope.");
  }
  const explicitScope = typeof tokens.scope === "string";
  // RFC 6749 permits omission only when the grant matches the request. An
  // omitted scope does not establish revocation of earlier account grants.
  const heldScopes = new Set(
    (explicitScope
      ? (tokens.scope as string).split(/[ ,]+/)
      : mergeWorkspaceOAuthValues(
          ["openid", "email"],
          mergeWorkspaceOAuthValues(requested, optional),
        )
    )
      .filter(Boolean)
      .map(normalizeOAuthScope),
  );
  const missingScopes = requested.filter((scope) => !heldScopes.has(scope));
  return {
    heldScopes,
    explicitScope,
    scopes: mergeWorkspaceOAuthValues(requested, optional).filter((scope) =>
      heldScopes.has(scope),
    ),
    missingScopes,
    missingRequired: missingScopes.some((scope) => !optional.includes(scope)),
  };
}

async function dropGoogleScopesTokenLacks(
  connectionId: string,
  accountId: string,
  heldScopes: ReadonlySet<string>,
): Promise<void> {
  const connections = await listWorkspaceConnections({ includeDisabled: true });
  for (const sibling of connections) {
    if (
      sibling.id === connectionId ||
      sibling.accountId !== accountId ||
      getWorkspaceConnectionProvider(sibling.provider)?.oauth?.provider !==
        "google"
    ) {
      continue;
    }
    const scopes = sibling.scopes.filter((scope) =>
      heldScopes.has(normalizeOAuthScope(scope)),
    );
    if (scopes.length === sibling.scopes.length) continue;
    await upsertWorkspaceConnection({ ...sibling, scopes });
  }
}

function isTargetAccountEmail(value: unknown): value is string {
  return (
    typeof value === "string" && value.length <= 320 && value.includes("@")
  );
}

function parseRequestedWorkspaceOAuthScopes(
  value: unknown,
  allowedScopes: readonly string[],
): string[] | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > 2_048) return null;
  const scopes = value.trim().split(/\s+/).filter(Boolean);
  return isAllowedWorkspaceOAuthScopes(scopes, allowedScopes) ? scopes : null;
}

function isAllowedWorkspaceOAuthScopes(
  scopes: readonly unknown[],
  allowedScopes: readonly string[],
): scopes is readonly string[] {
  return (
    scopes.length > 0 &&
    scopes.length <= allowedScopes.length &&
    scopes.every((scope) => typeof scope === "string" && scope.length > 0) &&
    new Set(scopes).size === scopes.length &&
    scopes.every((scope) => allowedScopes.includes(scope as string))
  );
}

export function mergeWorkspaceOAuthValues(
  existing: readonly string[],
  incoming: readonly string[],
): string[] {
  return [...new Set([...existing, ...incoming])];
}

function preserveSigmaWorkspaceOAuthAppAccess(
  existing: readonly string[] | undefined,
  appId: string,
): string[] {
  if (existing?.length === 0) return [];
  return mergeWorkspaceOAuthValues(existing ?? [], [appId]);
}

function clientCredentialKeyPairs(
  provider: GenericWorkspaceOAuthProvider,
): Array<readonly [string, string]> {
  const prefix = isGoogleWorkspaceOAuthProvider(provider)
    ? "GOOGLE"
    : provider.toUpperCase();
  if (provider === "github") {
    return [
      ["GITHUB_INTEGRATION_CLIENT_ID", "GITHUB_INTEGRATION_CLIENT_SECRET"],
      ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
    ];
  }
  if (provider === "hubspot") {
    return [
      ["HUBSPOT_INTEGRATION_CLIENT_ID", "HUBSPOT_INTEGRATION_CLIENT_SECRET"],
      ["HUBSPOT_CLIENT_ID", "HUBSPOT_CLIENT_SECRET"],
    ];
  }
  if (provider === "salesforce") {
    return [
      [
        "SALESFORCE_INTEGRATION_CLIENT_ID",
        "SALESFORCE_INTEGRATION_CLIENT_SECRET",
      ],
      ["SALESFORCE_CLIENT_ID", "SALESFORCE_CLIENT_SECRET"],
      ["SALESFORCE_CONSUMER_KEY", "SALESFORCE_CONSUMER_SECRET"],
    ];
  }
  return [[`${prefix}_CLIENT_ID`, `${prefix}_CLIENT_SECRET`]];
}

function normalizeSalesforceInstanceUrl(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      (host !== "salesforce.com" && !host.endsWith(".salesforce.com"))
    ) {
      return null;
    }
    return new URL(url.origin);
  } catch {
    return null;
  }
}

function parseSalesforceIdentityUrl(
  value: string | undefined,
): { organizationId: string; url: URL } | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      (host !== "salesforce.com" && !host.endsWith(".salesforce.com"))
    ) {
      return null;
    }
    const match = url.pathname.match(/^\/id\/([^/]+)\/[^/]+\/?$/);
    if (!match?.[1]) return null;
    return { organizationId: match[1], url };
  } catch {
    return null;
  }
}

export function resolveSalesforceOAuthLoginUrl(
  environment: string | undefined,
): string | null {
  const normalized = environment?.trim().toLowerCase();
  if (!normalized || normalized === "production") {
    return SALESFORCE_PRODUCTION_LOGIN_URL;
  }
  if (normalized === "sandbox") return SALESFORCE_SANDBOX_LOGIN_URL;
  return null;
}

export function salesforceOAuthEndpoint(
  loginUrl: string,
  phase: "authorize" | "token",
): string {
  if (
    loginUrl !== SALESFORCE_PRODUCTION_LOGIN_URL &&
    loginUrl !== SALESFORCE_SANDBOX_LOGIN_URL
  ) {
    throw new Error("Invalid Salesforce OAuth login URL.");
  }
  return `${loginUrl}/services/oauth2/${phase}`;
}

async function resolveProviderClientCredentials(
  provider: GenericWorkspaceOAuthProvider,
): Promise<[string | null, string | null]> {
  for (const [idKey, secretKey] of clientCredentialKeyPairs(provider)) {
    const [clientId, clientSecret] = await Promise.all([
      resolveSecret(idKey),
      resolveSecret(secretKey),
    ]);
    if (clientId && clientSecret) return [clientId, clientSecret];
  }
  return [null, null];
}

function flowCookieName(
  provider: GenericWorkspaceOAuthProvider,
  flowId: string,
): string {
  return workspaceOAuthFlowCookieName(provider, flowId);
}

function legacyFlowCookieName(provider: GenericWorkspaceOAuthProvider): string {
  return `an_workspace_oauth_${provider}`;
}

function normalizedAppIdOrNull(value: string | undefined): string | null {
  const normalized = value?.trim().toLowerCase();
  return normalized && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(normalized)
    ? normalized
    : null;
}

function currentWorkspaceProviderOAuthAppId(): string | null {
  const app = getAppConfig().app;
  return normalizedAppIdOrNull(app.workspaceId ?? app.id);
}

function sigmaOAuthFlowMatchesCurrentApp(
  flow: WorkspaceProviderOAuthFlow,
): boolean {
  const appId = currentWorkspaceProviderOAuthAppId();
  return Boolean(
    appId &&
    flow.scope === "user" &&
    normalizedAppIdOrNull(flow.appId) === appId,
  );
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function parseWorkspaceProviderOAuthScope(
  value: string | undefined,
): WorkspaceProviderOAuthScope | null {
  if (value === undefined) return "organization";
  return isWorkspaceProviderOAuthScope(value) ? value : null;
}

function scalarText(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return text(value);
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function methodNotAllowed(event: H3Event) {
  return oauthFlowFailure(event, 405, "Method not allowed");
}

function unauthorized(event: H3Event) {
  return oauthFlowFailure(event, 401, "Authentication required");
}

async function requireWorkspaceProviderOAuthAccess(
  event: H3Event,
  appId?: string,
  requestedScope: WorkspaceProviderOAuthScope = "organization",
): Promise<
  | (Awaited<ReturnType<typeof getOrgContext>> & {
      oauthScope: WorkspaceProviderOAuthScope;
    })
  | null
> {
  const context = await getOrgContext(event);
  if (!context || !context.orgId) {
    setResponseStatus(event, 403);
    return null;
  }
  if (requestedScope === "user") {
    return { ...context, oauthScope: "user" };
  }
  if (
    requestedScope === "organization" &&
    canConnectWorkspaceProviderOAuth(context.orgId, context.role)
  ) {
    return { ...context, oauthScope: "organization" };
  }
  if (
    requestedScope === "app" &&
    canConnectWorkspaceProviderOAuth(context.orgId, context.role)
  ) {
    return { ...context, oauthScope: "app" };
  }
  if (appId) {
    const descriptor = getRegisteredAppRoles(appId);
    if (descriptor?.roles.some((role) => role === "admin")) {
      const role = await resolveAppRole(descriptor, {
        userEmail: context.email,
        orgId: context.orgId,
      });
      if (role.status === "assigned" && role.roles.includes("admin")) {
        return { ...context, oauthScope: "app" };
      }
    }
  }
  setResponseStatus(event, 403);
  return null;
}
