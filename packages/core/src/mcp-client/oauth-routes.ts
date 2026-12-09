import crypto from "node:crypto";

import type { StoredOAuthClientInformation } from "@modelcontextprotocol/client";
import {
  deleteCookie,
  defineEventHandler,
  getMethod,
  getQuery,
  getRequestHeader,
  setChunkedCookie,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from "h3";

import { T3_CODE_AGENTS_LAB } from "../labs/core-labs.js";
import { getUserLabEnabled } from "../labs/store.js";
import { mcpSettingsMessagesForLocale } from "../localization/mcp-settings-messages.js";
import { resolveLocaleFromRequest } from "../localization/server.js";
import { encryptSecretValue } from "../secrets/crypto.js";
import {
  CredentialStoreUnavailableError,
  resolveSecretPairs,
} from "../server/credential-provider.js";
import { getH3App } from "../server/framework-request-handler.js";
import { canonicalFrameworkPathname } from "../server/framework-route-prefix.js";
import {
  getAppBasePath,
  getAppUrl,
  encodeOAuthState,
  oauthErrorPage,
  resolveOAuthRedirectUri,
} from "../server/google-oauth.js";
import {
  getOAuthRelayEndpoints,
  isSameOriginOAuthRelayRedeem,
  readOAuthRelayRedeemBody,
  readOAuthRelayStartRequest,
} from "../server/oauth-relay.js";
import { queryEchoSafeRedirect } from "../server/query-echo-safe-redirect.js";
import { runWithRequestContext } from "../server/request-context.js";
import { isWorkspaceOAuthCallbackRelayEnabled } from "../server/workspace-oauth.js";
import { MCP_OAUTH_FLOW_TTL_SECONDS } from "../shared/mcp-oauth-flow-ttl.js";
import { normalizeAppPath } from "../shared/sign-in-journey.js";
import { isValidWorkspaceAppIdFormat } from "../shared/workspace-app-id.js";
import {
  finishMcpOAuthAuthorization,
  isGoogleWorkspaceMcpServer,
  McpOAuthRegistrationUnsupportedError,
  readMcpOAuthCredentials,
  resolveMcpOAuthAuthorizationServerDiscovery,
  startMcpOAuthAuthorization,
  type McpOAuthCredentialBundle,
  type McpOAuthDiscoveryState,
  validateMcpOAuthCallbackIssuer,
} from "./oauth-client.js";
import {
  MCP_OAUTH_FLOW_COOKIE as FLOW_COOKIE,
  MCP_OAUTH_FLOW_COOKIE_CHUNK_SIZE as FLOW_COOKIE_CHUNK_SIZE,
  MCP_OAUTH_FLOW_COOKIE_MAX_CHUNKS as FLOW_COOKIE_MAX_CHUNKS,
  readMcpOAuthFlowCookiePayload,
} from "./oauth-flow-cookie.js";
import { normalizeMcpPrincipal, type McpPrincipal } from "./principal.js";
import {
  addOAuthRemoteServer,
  listRemoteServers,
  normalizeServerName,
  replaceOAuthRemoteServer,
  validateRemoteUrl,
  type StoredRemoteMcpServer,
  type RemoteMcpScope,
} from "./remote-store.js";
import { saveT3CodeConnection, T3_CODE_OAUTH_PURPOSE } from "./t3-code.js";

const getOrgContext: (typeof import("../org/context.js"))["getOrgContext"] = (
  ...args
) =>
  import("../org/context.js").then(({ getOrgContext }) =>
    getOrgContext(...args),
  );

function safeReturnPath(raw: string | null | undefined): string {
  const basePath = getAppBasePath();
  return normalizeAppPath(raw, basePath) ?? (basePath || "/");
}

async function getSessionForEvent(event: H3Event) {
  const { getSession } = await import("../server/auth.js");
  return getSession(event);
}

export function resolveTrustedMcpOAuthAuthorizationScope(
  serverUrl: URL,
): string | undefined {
  return serverUrl.origin === "https://mcp.builder.io" &&
    serverUrl.pathname.replace(/\/+$/, "") === "/mcp/publish" &&
    !serverUrl.search &&
    !serverUrl.hash
    ? "mcp:publish:read"
    : undefined;
}

function isBuilderPublishMcpServer(serverUrl: URL): boolean {
  return resolveTrustedMcpOAuthAuthorizationScope(serverUrl) !== undefined;
}

export type McpOAuthScopeViolation =
  | "organization-scope-required"
  | "personal-scope-required";

export type McpOAuthScopeResolution =
  | { ok: true; scope: RemoteMcpScope }
  | { ok: false; violation: McpOAuthScopeViolation };

const FLOW_TTL_SECONDS = MCP_OAUTH_FLOW_TTL_SECONDS;
const MCP_WORKSPACE_STATE_PROVIDER = "mcp";

const MANAGED_MCP_OAUTH_CLIENTS: ReadonlyArray<{
  serverOrigins: ReadonlyArray<string>;
  credentialPairs: ReadonlyArray<readonly [string, string]>;
  allowOrganizationScope?: boolean;
  requireClientCredentials?: boolean;
}> = [
  {
    serverOrigins: ["https://mcp.hubspot.com"],
    requireClientCredentials: true,
    credentialPairs: [
      ["HUBSPOT_MCP_CLIENT_ID", "HUBSPOT_MCP_CLIENT_SECRET"],
      ["HUBSPOT_INTEGRATION_CLIENT_ID", "HUBSPOT_INTEGRATION_CLIENT_SECRET"],
      ["HUBSPOT_CLIENT_ID", "HUBSPOT_CLIENT_SECRET"],
    ],
  },
  {
    serverOrigins: [
      "https://gmailmcp.googleapis.com",
      "https://drivemcp.googleapis.com",
      "https://docsmcp.googleapis.com",
      "https://sheetsmcp.googleapis.com",
      "https://slidesmcp.googleapis.com",
      "https://calendarmcp.googleapis.com",
      "https://chatmcp.googleapis.com",
      "https://people.googleapis.com",
    ],
    requireClientCredentials: true,
    credentialPairs: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
  },
  {
    serverOrigins: ["https://workspacemcp.googleapis.com"],
    requireClientCredentials: true,
    credentialPairs: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
  },
  {
    serverOrigins: ["https://mcp.gong.io"],
    allowOrganizationScope: true,
    credentialPairs: [["GONG_MCP_CLIENT_ID", "GONG_MCP_CLIENT_SECRET"]],
  },
];

export interface McpOAuthFlow {
  name: string;
  url: string;
  description?: string;
  scope: RemoteMcpScope;
  scopeId: string;
  owner: string;
  orgId?: string;
  redirectUri: string;
  state: string;
  codeVerifier: string;
  clientInformation: StoredOAuthClientInformation;
  discoveryState?: McpOAuthDiscoveryState;
  authorizationScope?: string;
  returnUrl?: string;
  replaceServerId?: string;
  /** A T3 Code sign-in saves to its own store, not the MCP server list. */
  purpose?: typeof T3_CODE_OAUTH_PURPOSE;
  expiresAt: number;
}

export interface McpOAuthRoutesOptions {
  reconfigure: (target: {
    scope: RemoteMcpScope;
    scopeId: string;
    server: StoredRemoteMcpServer;
    principal: McpPrincipal;
  }) => Promise<boolean>;
}

export function resolveMcpOAuthReturnPath(
  connected: boolean,
  flow: Pick<McpOAuthFlow, "name" | "returnUrl">,
): string {
  if (!connected) return "/settings/integrations";

  // Popup callers opt in to the completion page; same-window flows need their
  // original return route after authorization.
  if (flow.returnUrl) {
    const returnUrl = new URL(flow.returnUrl, "https://agent-native.invalid");
    if (
      canonicalFrameworkPathname(returnUrl.pathname) ===
        "/_agent-native/oauth/popup" &&
      returnUrl.searchParams.get("complete") === "workspace-connection"
    ) {
      return `${returnUrl.pathname}${returnUrl.search}`;
    }
    return flow.returnUrl;
  }

  return `/settings/integrations?connected=mcp-${encodeURIComponent(flow.name)}`;
}

export function bindMcpOAuthAuthorizationScope(
  flow: Pick<McpOAuthFlow, "authorizationScope">,
  credentials: McpOAuthCredentialBundle,
): McpOAuthCredentialBundle {
  return flow.authorizationScope && !credentials.tokens.scope
    ? {
        ...credentials,
        tokens: { ...credentials.tokens, scope: flow.authorizationScope },
      }
    : credentials;
}

export function withStagedCookies(
  event: H3Event,
  response: Response,
): Response {
  const staged = event.res?.headers?.getSetCookie?.() ?? [];
  if (staged.length === 0) return response;
  const headers = new Headers(response.headers);
  for (const cookie of staged) headers.append("set-cookie", cookie);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function redirectWithStagedCookies(
  event: H3Event,
  location: string,
): Response {
  return withStagedCookies(
    event,
    new Response(null, {
      status: 302,
      headers: { Location: location, "Cache-Control": "no-store" },
    }),
  );
}

export function mountMcpOAuthRoutes(
  nitroApp: any,
  options: McpOAuthRoutesOptions,
): void {
  const mountedApps: WeakSet<object> = ((
    globalThis as any
  ).__agentNativeMcpOAuthMountedApps ??= new WeakSet<object>());
  if (mountedApps.has(nitroApp)) return;
  mountedApps.add(nitroApp);

  getH3App(nitroApp).use(
    "/_agent-native/mcp/servers/oauth",
    defineEventHandler(async (event: H3Event) => {
      const method = getMethod(event);
      const pathname = (event.url?.pathname || "")
        .replace(/^\/+/, "")
        .replace(/\/+$/, "");
      const parts = pathname ? pathname.split("/") : [];
      const relayRedeem =
        method === "POST" && parts.length === 1 && parts[0] === "callback";
      if (method !== "GET" && !relayRedeem) {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      if (relayRedeem) return handleMcpOAuthRelayRedeem(event, options);
      if (parts.length === 1 && parts[0] === "start") {
        return handleMcpOAuthStart(event);
      }
      if (parts.length === 1 && parts[0] === "callback") {
        return handleMcpOAuthCallback(event, options);
      }
      setResponseStatus(event, 404);
      return { error: "Not found" };
    }),
  );
}

async function handleMcpOAuthStart(
  event: H3Event,
): Promise<Response | Record<string, unknown>> {
  const session = await getSessionForEvent(event);
  if (!session?.email) return unauthorized(event);
  const principal = normalizeMcpPrincipal({ userEmail: session?.email });
  if (!principal) return unauthorized(event);

  const query = getQuery(event);
  const relayStart = readOAuthRelayStartRequest(event);
  if (relayStart.requested && !relayStart.endpoints) {
    return refuse(event, 400, "This deployment has no OAuth relay.");
  }
  const relayEndpoints = relayStart.requested ? relayStart.endpoints : null;
  const t3Code = query.purpose === T3_CODE_OAUTH_PURPOSE;
  if (t3Code) {
    const labOrg = await getOrgContext(event);
    const labEnabled = await getUserLabEnabled(
      session.email,
      T3_CODE_AGENTS_LAB,
      labOrg.orgId ? { orgId: labOrg.orgId } : {},
    );
    if (!labEnabled) {
      return refuse(
        event,
        403,
        "T3 Code agents is a Lab and isn't turned on. Turn it on in Settings › Labs.",
      );
    }
  }
  const reconnectServerId = t3Code ? undefined : text(query.serverId);
  const reconnectScope: RemoteMcpScope =
    !t3Code && query.scope === "org" ? "org" : "user";
  const reconnectOrg =
    reconnectScope === "org" ? await getOrgContext(event) : null;
  const reconnectScopeId =
    reconnectScope === "user" ? session.email : (reconnectOrg?.orgId ?? "");
  let reconnectServer:
    | Awaited<ReturnType<typeof listRemoteServers>>[number]
    | undefined;
  if (reconnectServerId) {
    if (
      reconnectScope === "org" &&
      (!reconnectScopeId || !isOrgAdmin(reconnectOrg?.role))
    ) {
      return refuse(
        event,
        reconnectScopeId ? 403 : 400,
        reconnectScopeId
          ? "Only organization owners and admins can reconnect an org MCP server."
          : "Join an organization before reconnecting an org MCP server.",
      );
    }
    reconnectServer = (
      await listRemoteServers(reconnectScope, reconnectScopeId)
    ).find((server) => server.id === reconnectServerId);
    if (!reconnectServer) {
      return refuse(event, 404, "MCP server was not found.");
    }
    if (!reconnectServer.oauthSecretKey) {
      return refuse(
        event,
        400,
        "This MCP server does not use OAuth credentials.",
      );
    }
  }

  const rawUrl = reconnectServer?.url ?? text(query.url);
  const rawName =
    reconnectServer?.name ??
    text(query.name) ??
    (t3Code ? "T3 Code" : undefined);
  const returnUrl = text(query.return);
  if (!rawUrl || !rawName) {
    return refuse(event, 400, "MCP OAuth requires a server name and URL.");
  }
  const urlCheck = validateRemoteUrl(rawUrl);
  if (!urlCheck.ok || !urlCheck.url) {
    return refuse(
      event,
      400,
      urlCheck.error ?? "MCP server URL is not allowed.",
    );
  }
  const name = normalizeServerName(rawName);
  if (!name) {
    return refuse(event, 400, "MCP server name is invalid.");
  }

  const resolvedScope = resolveMcpOAuthScope(
    urlCheck.url,
    t3Code ? "user" : query.scope,
    {
      allowManagedOrgReconnect:
        reconnectScope === "org" && Boolean(reconnectServer),
    },
  );
  if (!resolvedScope.ok) {
    return refuse(
      event,
      400,
      describeMcpOAuthScopeViolation(resolvedScope.violation),
    );
  }
  const requestedScope = resolvedScope.scope;
  const requestedOrgId = text(query.orgId);
  const org = requestedScope === "org" ? await getOrgContext(event) : null;
  const scope: RemoteMcpScope = requestedScope;
  const scopeId = scope === "user" ? session.email : (org?.orgId ?? "");
  if (scope === "org" && requestedOrgId && requestedOrgId !== scopeId) {
    return refuse(
      event,
      403,
      "The selected organization is not the active organization.",
    );
  }
  if (scope === "org" && (!scopeId || !isOrgAdmin(org?.role))) {
    return refuse(
      event,
      scopeId ? 403 : 400,
      scopeId
        ? "Only organization owners and admins can connect an org MCP server."
        : "Join an organization before connecting an org MCP server.",
    );
  }

  const useRootGoogleCallback =
    isWorkspaceOAuthCallbackRelayEnabled() &&
    isGoogleWorkspaceMcpServer(urlCheck.url!);
  const workspaceAppId = useRootGoogleCallback
    ? getWorkspaceOAuthAppId()
    : undefined;
  if (useRootGoogleCallback && !workspaceAppId) {
    return refuse(
      event,
      400,
      "Workspace MCP OAuth is missing its app callback id.",
    );
  }
  const requestContext = {
    userEmail: session.email,
    orgId: org?.orgId ?? undefined,
  };
  let clientInformation: StoredOAuthClientInformation | undefined;
  try {
    clientInformation = await runWithRequestContext(requestContext, () =>
      resolveManagedMcpOAuthClient(urlCheck.url!),
    );
  } catch (error) {
    return mcpOAuthStartFailureResponse(
      event,
      resolveMcpOAuthStartError(error),
    );
  }
  if (
    managedMcpOAuthClientFor(urlCheck.url!)?.requireClientCredentials &&
    !clientInformation
  ) {
    return mcpOAuthStartFailureResponse(
      event,
      {
        status: 400,
        body: { error: MCP_OAUTH_MANAGED_CLIENT_MISSING_MESSAGE },
      },
      {
        backHref: safeReturnPath(
          returnUrl || `${getAppBasePath()}/settings/integrations`,
        ),
        backLabel: mcpSettingsMessagesForLocale(
          resolveLocaleFromRequest({
            acceptLanguage: getRequestHeader(event, "accept-language"),
          }).locale,
        ).mcpOAuthBackToApp,
      },
    );
  }
  // A pre-registered client's redirect URI is fixed, so only a dynamically
  // registered client can register the relay callback instead.
  if (relayEndpoints && (useRootGoogleCallback || clientInformation)) {
    return refuse(
      event,
      400,
      "This MCP server's OAuth client can't complete sign-in from an embedded app. Open the app in its own tab to connect it.",
    );
  }
  // A pre-registered client has a fixed redirect URI on the shared workspace
  // callback. A dynamically registered client registers whatever URI this
  // flow sends, so keep it on this app's mount: the provider then returns the
  // user straight to the app that owns the flow cookie.
  const redirectUri =
    relayEndpoints?.callbackUrl ??
    resolveOAuthRedirectUri(
      event,
      useRootGoogleCallback
        ? "/_agent-native/google/callback"
        : "/_agent-native/mcp/servers/oauth/callback",
      { appScopedCallback: !useRootGoogleCallback && !clientInformation },
    );
  if (!redirectUri) {
    return refuse(event, 400, "Invalid MCP OAuth redirect URI.");
  }
  if (useRootGoogleCallback && !isRootGoogleCallback(redirectUri)) {
    return refuse(
      event,
      400,
      "Google Workspace MCP OAuth must use the shared callback.",
    );
  }

  const state = useRootGoogleCallback
    ? encodeOAuthState({
        redirectUri,
        app: workspaceAppId,
        provider: MCP_WORKSPACE_STATE_PROVIDER,
      })
    : crypto.randomUUID();
  const safeReturnUrl = returnUrl ? safeReturnPath(returnUrl) : undefined;
  try {
    const started = await runWithRequestContext(requestContext, async () => {
      const storedCredentials =
        reconnectServer?.oauthSecretKey && reconnectScopeId
          ? await readMcpOAuthCredentials({
              key: reconnectServer.oauthSecretKey,
              scope,
              scopeId,
              serverUrl: urlCheck.url!.toString(),
            })
          : null;
      const oauthMetadataUrl = text(query.oauthMetadataUrl);
      const authorizationServerDiscovery = oauthMetadataUrl
        ? await resolveMcpOAuthAuthorizationServerDiscovery(oauthMetadataUrl)
        : undefined;
      const authorizationServerUrl =
        authorizationServerDiscovery?.authorizationServerUrl ??
        storedCredentials?.discoveryState?.authorizationServerUrl;
      const authorizationScope = resolveTrustedMcpOAuthAuthorizationScope(
        urlCheck.url!,
      );
      return startMcpOAuthAuthorization({
        serverUrl: urlCheck.url!.toString(),
        redirectUrl: redirectUri,
        state,
        ...(authorizationScope ? { scope: authorizationScope } : {}),
        ...(clientInformation ? { clientInformation } : {}),
        ...(authorizationServerUrl
          ? {
              discoveryState: authorizationServerDiscovery ?? {
                authorizationServerUrl,
              },
            }
          : {}),
      });
    });
    const flow: McpOAuthFlow = {
      name,
      url: urlCheck.url!.toString(),
      description: text(query.description),
      scope,
      scopeId,
      owner: session.email,
      ...(org?.orgId ? { orgId: org.orgId } : {}),
      redirectUri,
      state: started.state,
      codeVerifier: started.codeVerifier,
      clientInformation: started.clientInformation,
      ...(started.discoveryState
        ? { discoveryState: started.discoveryState }
        : {}),
      ...(resolveTrustedMcpOAuthAuthorizationScope(urlCheck.url!)
        ? {
            authorizationScope: resolveTrustedMcpOAuthAuthorizationScope(
              urlCheck.url!,
            ),
          }
        : {}),
      ...(safeReturnUrl ? { returnUrl: safeReturnUrl } : {}),
      ...(reconnectServerId ? { replaceServerId: reconnectServerId } : {}),
      ...(t3Code ? { purpose: T3_CODE_OAUTH_PURPOSE } : {}),
      expiresAt: Date.now() + FLOW_TTL_SECONDS * 1_000,
    };
    if (relayEndpoints) {
      // The relay redeem is a fetch from a cross-site frame, which only
      // carries a SameSite=None cookie in the frame's partition.
      setMcpOAuthFlowCookie(event, flow, true, { crossSite: true });
      setResponseHeader(event, "Cache-Control", "no-store");
      return {
        authorizationUrl: started.authorizationUrl.href,
        state: started.state,
      };
    }
    setMcpOAuthFlowCookie(event, flow, redirectUri.startsWith("https://"));
    return redirectWithStagedCookies(event, started.authorizationUrl.href);
  } catch (error) {
    const failure = resolveMcpOAuthStartError(error);
    return mcpOAuthStartFailureResponse(event, failure);
  }
}

export const MCP_OAUTH_MANAGED_CLIENT_MISSING_MESSAGE =
  "Managed MCP OAuth is not configured for this workspace. A workspace owner must register the OAuth client once; after that, any workspace member can connect a personal account.";

export type McpOAuthStartErrorBody = {
  error: string;
  errorCode?: string;
  retryable?: boolean;
};

export function describeMcpOAuthRegistrationUnsupported(
  authorizationServer: string | undefined,
): string {
  const named = authorizationServer
    ? `This server signs in through ${authorizationServer}, which`
    : "This server's sign-in provider";
  return `${named} does not let apps register themselves automatically, so the Connect button cannot complete OAuth. Connect it with an access token instead: create a token with the provider, then add the server with an "Authorization: Bearer <token>" header.`;
}

export function resolveMcpOAuthStartError(error: unknown): {
  status: 400 | 503;
  body: McpOAuthStartErrorBody;
} {
  if (error instanceof CredentialStoreUnavailableError) {
    return {
      status: 503,
      body: {
        error: error.message,
        errorCode: error.errorCode,
        retryable: error.retryable,
      },
    };
  }
  if (error instanceof McpOAuthRegistrationUnsupportedError) {
    return {
      status: 400,
      body: {
        error: describeMcpOAuthRegistrationUnsupported(
          authorizationServerLabel(error),
        ),
        errorCode: "oauth_dynamic_registration_unsupported",
        retryable: false,
      },
    };
  }
  return {
    status: 400,
    body: {
      error:
        "This MCP server could not start OAuth. Check that the server URL is correct, then try again.",
      errorCode: "oauth_start_failed",
    },
  };
}

function authorizationServerLabel(
  error: McpOAuthRegistrationUnsupportedError,
): string | undefined {
  const raw = error.issuer ?? error.authorizationServerUrl;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    return `${url.hostname}${url.pathname.replace(/\/+$/, "")}`;
    // coercion-ok: a non-URL issuer is still worth naming verbatim.
  } catch {
    return raw;
  }
}

export function mcpOAuthStartFailureResponse(
  event: H3Event,
  failure: { status: number; body: McpOAuthStartErrorBody },
  htmlOptions?: { backHref?: string; backLabel?: string },
): Response | Record<string, unknown> {
  if (!wantsHtmlResponse(event)) {
    setResponseStatus(event, failure.status);
    return failure.body;
  }
  return withStagedCookies(
    event,
    oauthErrorPage(failure.body.error, failure.status, htmlOptions),
  );
}

function refuse(
  event: H3Event,
  status: number,
  error: string,
): Response | Record<string, unknown> {
  return mcpOAuthStartFailureResponse(event, { status, body: { error } });
}

export function wantsHtmlResponse(event: H3Event): boolean {
  return (getRequestHeader(event, "accept") ?? "").includes("text/html");
}

function isManagedMcpOAuthServer(serverUrl: URL): boolean {
  const client = managedMcpOAuthClientFor(serverUrl);
  return Boolean(client && !client.allowOrganizationScope);
}

function managedMcpOAuthClientFor(serverUrl: URL) {
  return MANAGED_MCP_OAUTH_CLIENTS.find((client) =>
    client.serverOrigins.includes(serverUrl.origin),
  );
}

export function resolveMcpOAuthScope(
  serverUrl: URL,
  requestedScope: unknown,
  options?: { allowManagedOrgReconnect?: boolean },
): McpOAuthScopeResolution {
  if (isBuilderPublishMcpServer(serverUrl)) {
    return requestedScope === "org"
      ? { ok: true, scope: "org" }
      : { ok: false, violation: "organization-scope-required" };
  }
  if (
    isManagedMcpOAuthServer(serverUrl) &&
    requestedScope === "org" &&
    !options?.allowManagedOrgReconnect
  ) {
    return { ok: false, violation: "personal-scope-required" };
  }
  return { ok: true, scope: requestedScope === "org" ? "org" : "user" };
}

export function describeMcpOAuthScopeViolation(
  violation: McpOAuthScopeViolation,
): string {
  return violation === "organization-scope-required"
    ? "This connection must be set up for your workspace instead of a personal account. Ask a workspace owner or admin to set it up for the workspace."
    : "This connection must be set up as a personal connection instead of a workspace connection. Connect your own account to continue.";
}

export function stripMcpOAuthAppBasePath(
  path: string,
  basePath: string,
): string {
  const normalizedBase = `/${basePath.replace(/^\/+|\/+$/g, "")}`;
  if (normalizedBase === "/") return path;
  const suffixStart = path.search(/[?#]/);
  const pathname = suffixStart === -1 ? path : path.slice(0, suffixStart);
  const suffix = suffixStart === -1 ? "" : path.slice(suffixStart);
  if (pathname === normalizedBase) return `/${suffix}`;
  return pathname.startsWith(`${normalizedBase}/`)
    ? `${pathname.slice(normalizedBase.length)}${suffix}`
    : path;
}

export async function resolveManagedMcpOAuthClient(
  serverUrl: URL,
): Promise<StoredOAuthClientInformation | undefined> {
  const client = MANAGED_MCP_OAUTH_CLIENTS.find((candidate) =>
    candidate.serverOrigins.includes(serverUrl.origin),
  );
  if (!client) return undefined;

  const credentials = await resolveSecretPairs(client.credentialPairs, {
    allowUserScope: false,
    preferWorkspaceScope: true,
  });
  if (credentials) {
    const [clientId, clientSecret] = credentials;
    return {
      client_id: clientId,
      client_secret: clientSecret,
      token_endpoint_auth_method: "client_secret_post",
    } as StoredOAuthClientInformation;
  }
  return undefined;
}

interface McpOAuthCallbackResult {
  code?: string;
  state?: string;
  iss?: string;
  error?: string;
}

async function handleMcpOAuthCallback(
  event: H3Event,
  options: McpOAuthRoutesOptions,
): Promise<Response | Record<string, unknown>> {
  const query = getQuery(event);
  return finishMcpOAuthCallback(event, options, {
    code: text(query.code),
    state: text(query.state),
    iss: text(query.iss),
    error: text(query.error),
  });
}

async function handleMcpOAuthRelayRedeem(
  event: H3Event,
  options: McpOAuthRoutesOptions,
): Promise<Response | Record<string, unknown>> {
  const relay = getOAuthRelayEndpoints();
  if (!relay) return refuse(event, 404, "This deployment has no OAuth relay.");
  if (!isSameOriginOAuthRelayRedeem(event)) {
    return refuse(event, 403, "Cross-origin request rejected");
  }
  const body = await readOAuthRelayRedeemBody(event);
  if (!body) return refuse(event, 400, "Invalid OAuth relay result.");
  return finishMcpOAuthCallback(
    event,
    options,
    "code" in body
      ? { state: body.state, code: body.code, iss: body.iss }
      : { state: body.state, error: body.error },
    relay.callbackUrl,
  );
}

/**
 * `relayCallbackUrl` is set only for the relay redeem, which must finish a
 * flow started with the relay as its redirect URI and nothing else.
 */
async function finishMcpOAuthCallback(
  event: H3Event,
  options: McpOAuthRoutesOptions,
  { code, state, iss, error: providerError }: McpOAuthCallbackResult,
  relayCallbackUrl?: string,
): Promise<Response | Record<string, unknown>> {
  const session = await getSessionForEvent(event);
  if (!session?.email) return unauthorized(event);
  const authenticatedPrincipal = normalizeMcpPrincipal({
    userEmail: session?.email,
  });
  if (!authenticatedPrincipal) return unauthorized(event);

  const flow = readMcpOAuthFlowCookie(event);
  const org = flow?.scope === "org" ? await getOrgContext(event) : null;
  clearMcpOAuthFlowCookies(event, { crossSite: Boolean(relayCallbackUrl) });
  if (
    !state ||
    !flow ||
    !isValidMcpOAuthFlow(
      flow,
      session.email,
      org?.orgId ?? undefined,
      state,
      relayCallbackUrl,
    )
  ) {
    return refuse(event, 400, "MCP OAuth state is invalid or expired.");
  }
  try {
    validateMcpOAuthCallbackIssuer(flow.discoveryState, iss);
  } catch {
    return refuse(
      event,
      400,
      "MCP OAuth authorization response issuer is invalid.",
    );
  }
  if (providerError || !code) {
    return refuse(event, 400, "MCP OAuth authorization was not completed.");
  }
  if (flow.scope === "org" && !isOrgAdmin(org?.role)) {
    return refuse(
      event,
      403,
      "Only organization owners and admins can connect an org MCP server.",
    );
  }

  let persistedServer: StoredRemoteMcpServer;
  try {
    const finished = await runWithRequestContext(
      { userEmail: session.email, orgId: org?.orgId ?? undefined },
      () =>
        finishMcpOAuthAuthorization({
          serverUrl: flow.url,
          redirectUrl: flow.redirectUri,
          state: flow.state,
          clientInformation: flow.clientInformation,
          codeVerifier: flow.codeVerifier,
          discoveryState: flow.discoveryState,
          authorizationCode: code,
          iss,
        }),
    );
    const credentials = bindMcpOAuthAuthorizationScope(
      flow,
      finished.credentials,
    );
    if (flow.purpose === T3_CODE_OAUTH_PURPOSE) {
      await saveT3CodeConnection(flow.scopeId, { url: flow.url, credentials });
      if (relayCallbackUrl) return { ok: true, connected: true };
      return queryEchoSafeRedirect(
        event,
        redirectWithStagedCookies(
          event,
          getAppUrl(
            event,
            stripMcpOAuthAppBasePath(
              resolveMcpOAuthReturnPath(true, flow),
              getAppBasePath(),
            ),
          ),
        ),
      );
    }
    const result = flow.replaceServerId
      ? await replaceOAuthRemoteServer(
          flow.scope,
          flow.scopeId,
          flow.replaceServerId,
          credentials,
        )
      : await addOAuthRemoteServer(flow.scope, flow.scopeId, {
          name: flow.name,
          url: flow.url,
          description: flow.description,
          credentials,
        });
    if (!result.ok) {
      return refuse(event, 400, result.error);
    }
    persistedServer = result.server;
  } catch {
    return refuse(
      event,
      400,
      "MCP OAuth authorization could not be completed.",
    );
  }

  let connected = false;
  try {
    connected = await options.reconfigure({
      scope: flow.scope,
      scopeId: flow.scopeId,
      server: persistedServer,
      principal: {
        userEmail: authenticatedPrincipal.userEmail,
        orgId: org?.orgId ?? null,
      },
    });
  } catch (error) {
    console.warn("[mcp-client/oauth] saved server did not reconnect:", error);
  }
  if (relayCallbackUrl) return { ok: true, connected };
  const returnPath = resolveMcpOAuthReturnPath(connected, flow);
  return queryEchoSafeRedirect(
    event,
    redirectWithStagedCookies(
      event,
      getAppUrl(event, stripMcpOAuthAppBasePath(returnPath, getAppBasePath())),
    ),
  );
}

export function setMcpOAuthFlowCookie(
  event: H3Event,
  flow: McpOAuthFlow,
  secure: boolean,
  { crossSite = false }: { crossSite?: boolean } = {},
): void {
  const encrypted = encryptSecretValue(JSON.stringify(flow));
  const chunkCount = Math.ceil(encrypted.length / FLOW_COOKIE_CHUNK_SIZE);
  if (chunkCount > FLOW_COOKIE_MAX_CHUNKS) {
    throw new Error("MCP OAuth flow state exceeds the cookie size limit.");
  }
  setChunkedCookie(event, FLOW_COOKIE, encrypted, {
    httpOnly: true,
    ...(crossSite
      ? { secure: true, sameSite: "none" as const, partitioned: true }
      : { secure, sameSite: "lax" as const }),
    path: "/",
    maxAge: FLOW_TTL_SECONDS,
    chunkMaxLength: FLOW_COOKIE_CHUNK_SIZE,
  });
}

export function readMcpOAuthFlowCookie(event: H3Event): McpOAuthFlow | null {
  const result = readMcpOAuthFlowCookiePayload(event);
  return result.status === "ok"
    ? (result.value as unknown as McpOAuthFlow)
    : null;
}

export function clearMcpOAuthFlowCookies(
  event: H3Event,
  { crossSite = false }: { crossSite?: boolean } = {},
): void {
  // A partitioned cookie is only removed by a delete that is partitioned too.
  const attrs = crossSite
    ? {
        path: "/",
        secure: true,
        sameSite: "none" as const,
        partitioned: true,
      }
    : { path: "/" };
  deleteCookie(event, FLOW_COOKIE, attrs);
  for (let index = 1; index <= FLOW_COOKIE_MAX_CHUNKS; index += 1) {
    deleteCookie(event, `${FLOW_COOKIE}.${index}`, attrs);
  }
}

export function isValidMcpOAuthFlow(
  flow: McpOAuthFlow,
  email: string,
  orgId: string | undefined,
  state: string,
  relayCallbackUrl?: string,
): boolean {
  const scopeMatches =
    flow.scope === "user"
      ? flow.scopeId === email && !flow.orgId
      : flow.scope === "org" && flow.scopeId === orgId && flow.orgId === orgId;
  return (
    flow.expiresAt >= Date.now() &&
    flow.owner === email &&
    flow.state === state &&
    scopeMatches &&
    typeof flow.scopeId === "string" &&
    typeof flow.redirectUri === "string" &&
    (relayCallbackUrl
      ? flow.redirectUri === relayCallbackUrl
      : isMcpOAuthRedirectUri(flow.redirectUri))
  );
}

function getWorkspaceOAuthAppId(): string | undefined {
  const appId = getAppBasePath().replace(/^\/+|\/+$/g, "");
  return isValidWorkspaceAppIdFormat(appId) ? appId : undefined;
}

function isRootGoogleCallback(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      canonicalFrameworkPathname(url.pathname) ===
        "/_agent-native/google/callback" &&
      !url.search &&
      !url.hash
    );
  } catch {
    // coercion-ok: malformed callback URLs are invalid validation candidates.
    return false;
  }
}

function isMcpOAuthRedirectUri(value: string): boolean {
  try {
    const pathname = canonicalFrameworkPathname(new URL(value).pathname);
    return (
      pathname.endsWith("/_agent-native/mcp/servers/oauth/callback") ||
      pathname.endsWith("/_agent-native/google/callback")
    );
  } catch {
    // coercion-ok: malformed redirect URLs are invalid validation candidates.
    return false;
  }
}

function isOrgAdmin(role: unknown): boolean {
  return role === "owner" || role === "admin";
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function unauthorized(event: H3Event) {
  return refuse(event, 401, "Authentication required");
}
