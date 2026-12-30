/**
 * Remote MCP servers that authenticate with a workspace connection the user
 * already has, so one provider sign-in covers both its REST API and its MCP
 * server. Each provider is a descriptor: the built-in ones live in
 * `./providers/`, and an app can register providers whose connections it owns.
 */
import { getAppConfig } from "../app-config/index.js";
import type { ProviderApiId } from "../provider-api/index.js";
import { runWithRequestContext } from "../server/request-context.js";
import { normalizeMcpUrl } from "../shared/mcp-provider-hosts.js";
import type { WorkspaceConnectionForApp } from "../workspace-connections/store.js";
import type { McpHttpServerConfig, McpServerConfig } from "./config.js";
import type { McpPrincipal } from "./principal.js";
import { BUILT_IN_WORKSPACE_CONNECTION_MCP_PROVIDERS } from "./providers/index.js";
import { mergedConfigKey } from "./remote-store.js";

export interface McpWorkspaceConnectionAuth {
  provider: ProviderApiId;
  connectionId: string;
  /** The connection owner, who is also the MCP principal. */
  ownerEmail: string;
  orgId: string | null;
  appId: string;
  /** How the provider's token is read: an OAuth access token, or a stored bearer token. Absent means OAuth. */
  token?: "oauth" | "bearer";
  /** Set when the endpoint comes from the connection: the token is sent only while the connection still names it. */
  endpoint?: string;
  /** The connection-derived headers sent with that endpoint; the token is sent only while the connection still derives them. */
  endpointHeaders?: Record<string, string>;
}

/** How one provider's workspace connection becomes a remote MCP server. */
export interface WorkspaceConnectionMcpProvider {
  provider: ProviderApiId;
  /** An OAuth access token, or a bearer credential resolved through the provider API. */
  token: "oauth" | "bearer";
  /** Whether the connection's owner may act through it for this caller. */
  qualifies: (connection: WorkspaceConnectionForApp, caller: string) => boolean;
  /** The endpoint this connection authorizes, or null when it names none. */
  url: (connection: WorkspaceConnectionForApp) => string | null;
  /** Set when the endpoint does not depend on the connection, so a server the user added there skips the connection read. */
  fixedUrl?: string;
  /** Static headers; never a credential, which is resolved per request. */
  headers?: (connection: WorkspaceConnectionForApp) => Record<string, string>;
  /** Why the connection's stored credential cannot be used, or null when it can. A throw reports it as unchecked. */
  credentialProblem?: (args: {
    connection: WorkspaceConnectionForApp;
    orgId: string | null;
  }) => Promise<string | null>;
  description: string;
  /** Names the qualifying connections in the ambiguity error. */
  connectionNoun: string;
}

// Carries the error of a connection whose endpoint is unknown.
const UNREADABLE_CONNECTION_URL = "https://invalid.invalid";

const workspaceConnectionMcpProviders = new Map<
  string,
  WorkspaceConnectionMcpProvider
>(
  BUILT_IN_WORKSPACE_CONNECTION_MCP_PROVIDERS.map((descriptor) => [
    descriptor.provider,
    descriptor,
  ]),
);

/**
 * Derive an MCP server from a provider's workspace connections. One provider
 * has one descriptor; registering it again replaces the earlier one.
 */
export function registerWorkspaceConnectionMcpProvider(
  descriptor: WorkspaceConnectionMcpProvider,
): void {
  workspaceConnectionMcpProviders.set(descriptor.provider, descriptor);
}

// Same order as the agent-chat runtime app id, so MCP sees the grants the
// app's own actions see.
function currentAppId(): string | null {
  const app = getAppConfig().app;
  const value = (app.id ?? app.template ?? app.workspaceId ?? app.packageName)
    ?.trim()
    .toLowerCase();
  return value || null;
}

/**
 * Add one MCP server per provider for which the principal can use a connected
 * workspace connection granted to this app (see each provider's `qualifies`).
 * A server already configured for the same endpoint wins, so tools are not
 * duplicated.
 */
export async function addWorkspaceConnectionMcpServers(
  servers: Record<string, McpServerConfig>,
  principal: McpPrincipal,
): Promise<void> {
  const appId = currentAppId();
  if (!appId) return;
  const { resolveWorkspaceConnectionsForApp } =
    await import("../workspace-connections/store.js");
  const caller = principal.userEmail.trim().toLowerCase();
  const alreadyConfigured = (url: string) =>
    Object.values(servers).some(
      (server) =>
        server.type === "http" &&
        normalizeMcpUrl(server.url) === normalizeMcpUrl(url),
    );
  for (const entry of workspaceConnectionMcpProviders.values()) {
    const { provider, description } = entry;
    const keyFor = (url: string) =>
      mergedConfigKey(
        "user",
        {
          id: `workspace_connection_${provider}`,
          name: provider,
          url,
          createdAt: 0,
        },
        principal.userEmail,
      );
    if (entry.fixedUrl && alreadyConfigured(entry.fixedUrl)) continue;
    let connections: WorkspaceConnectionForApp[];
    try {
      connections = (
        await runWithRequestContext(
          {
            userEmail: principal.userEmail,
            ...(principal.orgId ? { orgId: principal.orgId } : {}),
          },
          () => resolveWorkspaceConnectionsForApp({ appId, provider }),
        )
      ).filter(
        (connection) =>
          connection.status === "connected" &&
          entry.qualifies(connection, caller),
      );
    } catch (error) {
      // Keep other MCP servers working, but report this one as unreadable
      // rather than as an absent connection.
      const url = entry.fixedUrl ?? UNREADABLE_CONNECTION_URL;
      // The placeholder is shared, so another provider's error there must not
      // hide this one.
      if (!entry.fixedUrl || !alreadyConfigured(url)) {
        servers[keyFor(url)] = {
          type: "http",
          url,
          description,
          configurationError: new Error(
            `The ${provider} workspace connection could not be read.`,
            { cause: error },
          ),
        };
      }
      continue;
    }
    const connection = connections.at(0);
    if (!connection) continue;
    // The server has no account selector, so with two connections (e.g. a
    // sandbox and a production account) any pick could act on the wrong one,
    // even when the first names no endpoint of its own.
    if (connections.length > 1) {
      const url = entry.url(connection) ?? UNREADABLE_CONNECTION_URL;
      if (url !== UNREADABLE_CONNECTION_URL && alreadyConfigured(url)) continue;
      servers[keyFor(url)] = {
        type: "http",
        url,
        description,
        configurationError: new Error(
          `You have ${connections.length} ${entry.connectionNoun} connections for this app, so the ${provider} MCP server can't tell which account to use. Disconnect the extra ones, or add the ${provider} MCP server yourself.`,
        ),
      };
      continue;
    }
    const url = entry.url(connection);
    if (!url || alreadyConfigured(url)) continue;
    let credentialProblem: string | null;
    try {
      credentialProblem =
        (await entry.credentialProblem?.({
          connection,
          orgId: principal.orgId,
        })) ?? null;
    } catch (error) {
      servers[keyFor(url)] = {
        type: "http",
        url,
        description,
        configurationError: new Error(
          `The ${provider} connection's token could not be checked.`,
          { cause: error },
        ),
      };
      continue;
    }
    if (credentialProblem) {
      servers[keyFor(url)] = {
        type: "http",
        url,
        description,
        configurationError: new Error(credentialProblem),
      };
      continue;
    }
    const headers = entry.headers?.(connection);
    servers[keyFor(url)] = {
      type: "http",
      url,
      description,
      ...(headers ? { headers } : {}),
      workspaceConnection: {
        provider,
        connectionId: connection.id,
        ownerEmail: principal.userEmail,
        orgId: principal.orgId,
        appId,
        token: entry.token,
        ...(entry.fixedUrl
          ? {}
          : {
              endpoint: url,
              ...(headers ? { endpointHeaders: headers } : {}),
            }),
      },
    };
  }
}

function sameHeaders(
  a: Record<string, string> | undefined,
  b: Record<string, string> | undefined,
): boolean {
  const sorted = (headers: Record<string, string> | undefined) =>
    JSON.stringify(
      Object.entries(headers ?? {}).sort(([x], [y]) => x.localeCompare(y)),
    );
  return sorted(a) === sorted(b);
}

// The MCP manager keeps a server config for a while, so a connection edited to
// another account or environment must not have its token sent with the old
// endpoint or headers. A row that is not connected may be mid-edit, with its
// token already replaced.
async function assertEndpointStillCurrent(
  auth: McpWorkspaceConnectionAuth,
  endpoint: string,
): Promise<void> {
  const entry = workspaceConnectionMcpProviders.get(auth.provider);
  const { resolveWorkspaceConnectionsForApp } =
    await import("../workspace-connections/store.js");
  const connection = (
    await resolveWorkspaceConnectionsForApp({
      appId: auth.appId,
      provider: auth.provider,
    })
  ).find((candidate) => candidate.id === auth.connectionId);
  const current =
    connection?.status === "connected" && entry ? entry.url(connection) : null;
  if (
    !connection ||
    !entry ||
    !current ||
    normalizeMcpUrl(current) !== normalizeMcpUrl(endpoint) ||
    !sameHeaders(entry.headers?.(connection), auth.endpointHeaders)
  ) {
    throw new Error(
      `The ${auth.provider} connection is not connected to this MCP server right now, so its token was not sent. The MCP server list refreshes shortly.`,
    );
  }
}

/**
 * Resolve the bearer for one MCP request from the owner's workspace
 * connection, refreshing an OAuth token through the connection's own refresh
 * path. The token is sent to the provider's MCP endpoint only; it is never
 * persisted on the server config or shown to the agent.
 */
export async function resolveWorkspaceConnectionMcpBearer(
  auth: McpWorkspaceConnectionAuth,
): Promise<string> {
  const { createProviderApiRuntime, resolveProviderApiBearerToken } =
    await import("../provider-api/index.js");
  const runtime = createProviderApiRuntime({ appId: auth.appId });
  return runWithRequestContext(
    {
      userEmail: auth.ownerEmail,
      ...(auth.orgId ? { orgId: auth.orgId } : {}),
    },
    async () => {
      if (auth.endpoint) await assertEndpointStillCurrent(auth, auth.endpoint);
      const token =
        auth.token === "bearer"
          ? await resolveProviderApiBearerToken(runtime, {
              provider: auth.provider,
              connectionId: auth.connectionId,
            })
          : (
              await runtime.resolveOAuthAccessToken({
                provider: auth.provider,
                connectionId: auth.connectionId,
              })
            ).accessToken;
      // Checked again after the read: a token replaced meanwhile was written
      // after its connection stopped being connected here, so this catches it.
      if (auth.endpoint) await assertEndpointStillCurrent(auth, auth.endpoint);
      return token;
    },
  );
}

export function isWorkspaceConnectionMcpServer(
  config: McpServerConfig,
): config is McpHttpServerConfig & {
  workspaceConnection: McpWorkspaceConnectionAuth;
} {
  return config.type === "http" && !!config.workspaceConnection;
}
