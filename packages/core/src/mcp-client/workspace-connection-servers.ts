/**
 * Remote MCP servers that authenticate with a workspace connection the user
 * already has, so one provider sign-in covers both its REST API and its MCP
 * server. HubSpot accepts the OAuth token behind a personal connection at
 * mcp.hubspot.com; dbt Cloud accepts the token behind its connection at the
 * account's own MCP host.
 */
import { getAppConfig } from "../app-config/index.js";
import { dbtCloudHosts } from "../provider-api/dbt-cloud.js";
import type { ProviderApiId } from "../provider-api/index.js";
import { runWithRequestContext } from "../server/request-context.js";
import { normalizeMcpUrl } from "../shared/mcp-provider-hosts.js";
import type { WorkspaceConnectionForApp } from "../workspace-connections/store.js";
import type { McpHttpServerConfig, McpServerConfig } from "./config.js";
import type { McpPrincipal } from "./principal.js";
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
}

interface WorkspaceConnectionMcpProvider {
  provider: ProviderApiId;
  token: "oauth" | "bearer";
  /** Whether the connection's owner may act through it for this caller. */
  qualifies: (connection: WorkspaceConnectionForApp, caller: string) => boolean;
  /** The endpoint this connection authorizes, or null when it names none. */
  url: (connection: WorkspaceConnectionForApp) => string | null;
  /** Set when the endpoint does not depend on the connection, so a server the user added there skips the connection read. */
  fixedUrl?: string;
  headers?: (connection: WorkspaceConnectionForApp) => Record<string, string>;
  description: string;
  /** Names the qualifying connections in the ambiguity error. */
  connectionNoun: string;
}

// The chat verifies dbt metric answers against Analytics'
// query-dbt-semantic-metric results, so metrics stay on that action. Admin API
// holds the job-run writes; SQL needs a personal token a service token lacks.
export const DBT_MCP_DISABLED_TOOLSETS = "semantic_layer,admin_api,sql";
const DBT_ENVIRONMENT_CONFIG_KEY = "semanticLayerEnvironmentId";
const DBT_BASE_URL_CONFIG_KEY = "semanticLayerBaseUrl";
const DBT_TOKEN_KEY = "DBT_SEMANTIC_LAYER_TOKEN";
// Carries the error of a connection that could not be read, whose endpoint is unknown.
const UNREADABLE_CONNECTION_URL = "https://invalid.invalid";

function dbtEnvironmentId(connection: WorkspaceConnectionForApp): string {
  const value = connection.config[DBT_ENVIRONMENT_CONFIG_KEY];
  return typeof value === "string" ? value.trim() : "";
}

// Matches Analytics' dbt readiness: a digits-only environment ID, and the token
// referenced by the connection or by this app's grant of it.
function dbtConnectionReady(connection: WorkspaceConnectionForApp): boolean {
  return (
    /^\d+$/.test(dbtEnvironmentId(connection)) &&
    [
      ...connection.credentialRefs,
      ...(connection.explicitGrant?.credentialRefs ?? []),
    ].some((ref) => ref.key.trim().toUpperCase() === DBT_TOKEN_KEY)
  );
}

const WORKSPACE_CONNECTION_MCP_PROVIDERS: readonly WorkspaceConnectionMcpProvider[] =
  [
    {
      provider: "hubspot",
      token: "oauth",
      // Organization- and app-scoped connections never qualify, even ones the
      // principal created: they may have been authorized as another provider
      // user, and a HubSpot MCP call must act as the caller.
      qualifies: (connection, caller) =>
        connection.ownerEmail.trim().toLowerCase() === caller &&
        connection.config.workspaceConnectionScope === "user",
      url: () => "https://mcp.hubspot.com",
      fixedUrl: "https://mcp.hubspot.com",
      description: "hubspot through your hubspot workspace connection",
      connectionNoun: "personal hubspot",
    },
    {
      provider: "dbt",
      token: "bearer",
      // The organization's read-only service token is shared by design, and
      // the write toolsets are disabled below.
      qualifies: dbtConnectionReady,
      url: (connection) =>
        dbtCloudHosts(connection.config[DBT_BASE_URL_CONFIG_KEY])?.mcpUrl ??
        null,
      headers: (connection) => ({
        "x-dbt-prod-environment-id": dbtEnvironmentId(connection),
        "x-dbt-disable-toolsets": DBT_MCP_DISABLED_TOOLSETS,
      }),
      connectionNoun: "dbt",
      description:
        "dbt Cloud models, lineage, tests and freshness through the organization's dbt connection",
    },
  ];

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
  for (const entry of WORKSPACE_CONNECTION_MCP_PROVIDERS) {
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
      if (!alreadyConfigured(url)) {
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
    const url = entry.url(connection);
    if (!url || alreadyConfigured(url)) continue;
    // The server has no account selector, so with two connections (e.g. a
    // sandbox and a production account) any pick could act on the wrong one.
    if (connections.length > 1) {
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
      },
    };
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
    async () =>
      auth.token === "bearer"
        ? resolveProviderApiBearerToken(runtime, {
            provider: auth.provider,
            connectionId: auth.connectionId,
          })
        : (
            await runtime.resolveOAuthAccessToken({
              provider: auth.provider,
              connectionId: auth.connectionId,
            })
          ).accessToken,
  );
}

export function isWorkspaceConnectionMcpServer(
  config: McpServerConfig,
): config is McpHttpServerConfig & {
  workspaceConnection: McpWorkspaceConnectionAuth;
} {
  return config.type === "http" && !!config.workspaceConnection;
}
