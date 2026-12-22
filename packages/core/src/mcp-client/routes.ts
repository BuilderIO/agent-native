/**
 * HTTP routes for user- and org-scope remote MCP server management.
 *
 * Mounted under `/_agent-native/mcp/servers` by `agent-chat-plugin` —
 * requires a reference to the running `McpClientManager` so mutations can
 * hot-reload the configured server set.
 *
 *   GET    /_agent-native/mcp/servers           list user + org servers
 *   GET    /_agent-native/mcp/servers/runtime-config
 *                                                reserved; returns 410 until a
 *                                                desktop capability broker exists
 *   POST   /_agent-native/mcp/servers           add a server
 *   DELETE /_agent-native/mcp/servers/:id       remove a server (scope via ?scope=)
 *   POST   /_agent-native/mcp/servers/:id/test  dry-run connect (no persist)
 *   POST   /_agent-native/mcp/servers/:id/reconnect retry connect + refresh
 *   POST   /_agent-native/mcp/servers/test      dry-run a URL before persisting
 *   GET    /_agent-native/mcp/builtin           list built-in capability toggles
 *   POST   /_agent-native/mcp/builtin           update built-in capability toggles
 *   POST   /_agent-native/mcp/apps/call-tool    mediated same-server app tool call
 *   POST   /_agent-native/mcp/apps/list-tools   list tools visible to an app iframe
 *   POST   /_agent-native/mcp/apps/read-resource read a ui:// app resource
 */

import { isToolVisibilityModelOnly } from "@modelcontextprotocol/ext-apps/app-bridge";
import {
  defineEventHandler,
  getMethod,
  getQuery,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from "h3";

import type { ActionRunContext } from "../action.js";
import { AppSecretDecryptionError } from "../secrets/errors.js";
import { getH3App } from "../server/framework-request-handler.js";
import { readBody } from "../server/h3-helpers.js";
import {
  privilegedRequestRefusal,
  refusesPrivilegedOperation,
} from "../server/privileged-operation.js";
import { runWithRequestContext } from "../server/request-context.js";
import { getOrgSetting } from "../settings/org-settings.js";
import { getUserSetting } from "../settings/user-settings.js";
import {
  areBuiltinMcpCapabilitiesSupported,
  BUILTIN_MCP_CAPABILITIES,
  getBuiltinMcpCapability,
  isBuiltinMcpCapabilityAvailable,
  listSupportedBuiltinMcpCapabilities,
  toBuiltinMcpServerConfig,
  type BuiltinMcpCapability,
  type BuiltinMcpCapabilityId,
} from "./builtin-capabilities.js";
import {
  listEnabledBuiltinMcpCapabilities,
  setBuiltinMcpCapabilityEnabled,
  setEnabledBuiltinMcpCapabilities,
} from "./builtin-store.js";
import type { McpConfig, McpServerConfig } from "./config.js";
import { loadMcpConfig, autoDetectMcpConfig } from "./config.js";
import { formatMcpConnectError } from "./errors.js";
import { fetchHubServers } from "./hub-client.js";
import {
  buildMcpToolName,
  fetchMcpOriginBound,
  parseMcpToolName,
  type McpClientManager,
  type McpTool,
} from "./manager.js";
import { mountMcpOAuthRoutes } from "./oauth-routes.js";
import {
  normalizeMcpPrincipal,
  resolveMcpPrincipalForEvent,
  type McpRequestPrincipal,
  type McpPrincipal,
} from "./principal.js";
import {
  InvalidMcpHeaderConfigurationError,
  McpHeaderSecretUnavailableError,
  addRemoteServer,
  listRemoteServers,
  mergedConfigKey,
  removeRemoteServer,
  toHttpServerConfigAsync,
  validateRemoteUrl,
  type RemoteMcpScope,
  type StoredRemoteMcpServer,
} from "./remote-store.js";
import { maskRemoteUrl } from "./remote-url.js";
import { isMcpToolAllowedForRequest } from "./visibility.js";
import { addWorkspaceConnectionMcpServers } from "./workspace-connection-servers.js";
import { loadWorkspaceMcpServers } from "./workspace-servers.js";

const getOrgContext: (typeof import("../org/context.js"))["getOrgContext"] = (
  ...args
) =>
  import("../org/context.js").then(({ getOrgContext }) =>
    getOrgContext(...args),
  );

export { formatMcpConnectError } from "./errors.js";

export class McpConfigUnreadableError extends Error {
  constructor(cause: unknown) {
    super(
      `Could not read MCP configuration from settings: ${(cause as any)?.message ?? cause}`,
    );
    this.name = "McpConfigUnreadableError";
    this.cause = cause;
  }
}

function redactHeaders(
  headers?: Record<string, string>,
): Record<string, { set: true }> | undefined {
  if (!headers) return undefined;
  const out: Record<string, { set: true }> = {};
  for (const k of Object.keys(headers)) out[k] = { set: true };
  return out;
}

// An org server's URL often carries its key, so only the people who manage the
// org see it whole. A missing role is not one of them.
function canSeeOrgServerUrls(role: string | null): boolean {
  return role === "owner" || role === "admin";
}

function projectForClient(
  stored: StoredRemoteMcpServer,
  scope: RemoteMcpScope,
  ownerId: string,
  status: ServerStatus,
  revealUrl: boolean,
): ClientServer {
  return {
    id: stored.id,
    scope,
    name: stored.name,
    url: revealUrl ? stored.url : maskRemoteUrl(stored.url),
    headers: redactHeaders(stored.headers),
    authMode: stored.oauthSecretKey
      ? "oauth"
      : stored.headerSecretKey || stored.headers
        ? "headers"
        : "none",
    description: stored.description,
    firstParty: stored.firstParty === true,
    createdAt: stored.createdAt,
    mergedId: mergedConfigKey(scope, stored, ownerId),
    status,
  };
}

function reconnectStatusForClient(
  manager: McpClientManager,
  mergedId: string,
): ServerStatus {
  const status = statusFor(manager, mergedId);
  if (status.state !== "error") return status;
  return {
    state: "error",
    error: formatMcpConnectError(status.error),
  };
}

export interface ClientServer {
  id: string;
  scope: RemoteMcpScope;
  name: string;
  url: string;
  headers?: Record<string, { set: true }>;
  authMode: "none" | "headers" | "oauth";
  description?: string;
  firstParty?: boolean;
  createdAt: number;
  mergedId: string;
  status: ServerStatus;
}

export interface ClientBuiltinCapability {
  id: BuiltinMcpCapabilityId;
  serverId: string;
  name: string;
  description: string;
  command: string;
  args: string[];
  exclusiveGroup?: string;
  available: boolean;
  unavailableReason?: string;
  notes?: string;
  enabled: { user: boolean; org: boolean };
  mergedIds: { user?: string; org?: string };
  status: { user?: ServerStatus; org?: ServerStatus };
}

type ServerStatus =
  | { state: "connected"; toolCount: number; error?: string }
  | { state: "error"; error: string }
  | { state: "unknown" };

function statusFor(
  manager: McpClientManager | null,
  mergedId: string,
): ServerStatus {
  if (!manager) return { state: "unknown" };
  const snap = manager.getStatus();
  if (snap.connectedServers.includes(mergedId)) {
    const toolCount = snap.tools.filter((t) => t.source === mergedId).length;
    const error = snap.errors[mergedId];
    return error
      ? { state: "connected", toolCount, error }
      : { state: "connected", toolCount };
  }
  if (snap.errors[mergedId]) {
    return { state: "error", error: snap.errors[mergedId] };
  }
  if (snap.configuredServers.includes(mergedId)) {
    return { state: "unknown" };
  }
  return { state: "unknown" };
}

function pseudoStoredBuiltin(
  capability: BuiltinMcpCapability,
): StoredRemoteMcpServer {
  return {
    id: `builtin_${capability.id}`,
    name: capability.serverId,
    url: `builtin:${capability.id}`,
    description: capability.description,
    createdAt: 0,
  };
}

export function builtinMergedConfigKey(
  scope: RemoteMcpScope,
  capability: BuiltinMcpCapability,
  ownerId: string,
): string {
  return mergedConfigKey(scope, pseudoStoredBuiltin(capability), ownerId);
}

/**
 * Build only the configuration visible to this authenticated principal.
 */
export async function buildMergedConfig(
  rawPrincipal: McpPrincipal,
): Promise<McpConfig | null> {
  const principal = normalizeMcpPrincipal(rawPrincipal);
  if (!principal) throw new Error("Authenticated MCP principal required");
  const base = loadMcpConfig() ?? autoDetectMcpConfig();
  const servers: Record<string, McpServerConfig> = { ...(base?.servers ?? {}) };
  const includeBuiltins = areBuiltinMcpCapabilitiesSupported();
  let userSetting: Record<string, unknown> | null;
  let orgSetting: Record<string, unknown> | null = null;
  let userBuiltinIds: BuiltinMcpCapabilityId[] = [];
  let orgBuiltinIds: BuiltinMcpCapabilityId[] = [];
  try {
    [userSetting, orgSetting, userBuiltinIds, orgBuiltinIds] =
      await Promise.all([
        getUserSetting(principal.userEmail, "mcp-servers-remote"),
        principal.orgId
          ? getOrgSetting(principal.orgId, "mcp-servers-remote")
          : Promise.resolve(null),
        includeBuiltins
          ? listEnabledBuiltinMcpCapabilities("user", principal.userEmail)
          : Promise.resolve([]),
        includeBuiltins && principal.orgId
          ? listEnabledBuiltinMcpCapabilities("org", principal.orgId)
          : Promise.resolve([]),
      ]);
  } catch (err) {
    throw new McpConfigUnreadableError(err);
  }
  const scopedSettings: Array<{
    scope: RemoteMcpScope;
    ownerId: string;
    value: Record<string, unknown> | null;
  }> = [
    { scope: "user", ownerId: principal.userEmail, value: userSetting },
    ...(principal.orgId
      ? [{ scope: "org" as const, ownerId: principal.orgId, value: orgSetting }]
      : []),
  ];
  for (const { scope, ownerId, value } of scopedSettings) {
    const list = (value as { servers?: StoredRemoteMcpServer[] } | null)
      ?.servers;
    if (!Array.isArray(list)) continue;
    for (const stored of list) {
      if (!stored || typeof stored.url !== "string" || !stored.name) continue;
      const mergedKey = mergedConfigKey(scope, stored, ownerId);
      try {
        servers[mergedKey] = await toHttpServerConfigAsync(
          scope,
          ownerId,
          stored,
        );
      } catch (error) {
        if (
          !(
            error instanceof InvalidMcpHeaderConfigurationError ||
            error instanceof AppSecretDecryptionError ||
            error instanceof McpHeaderSecretUnavailableError
          )
        ) {
          throw error;
        }
        servers[mergedKey] = {
          type: "http",
          url: stored.url,
          ...(stored.firstParty ? { firstParty: true } : {}),
          ...(stored.firstPartyAppId
            ? { firstPartyAppId: stored.firstPartyAppId }
            : {}),
          ...(stored.firstParty && scope === "org"
            ? { firstPartyOrgId: ownerId }
            : {}),
          description: stored.description,
          configurationError: error,
        };
      }
    }
  }
  if (includeBuiltins) {
    for (const { scope, ownerId, enabledIds } of [
      {
        scope: "user" as const,
        ownerId: principal.userEmail,
        enabledIds: userBuiltinIds,
      },
      ...(principal.orgId
        ? [
            {
              scope: "org" as const,
              ownerId: principal.orgId,
              enabledIds: orgBuiltinIds,
            },
          ]
        : []),
    ]) {
      for (const id of enabledIds) {
        const capability = getBuiltinMcpCapability(id);
        if (!capability || !isBuiltinMcpCapabilityAvailable(capability)) {
          continue;
        }
        servers[builtinMergedConfigKey(scope, capability, ownerId)] =
          toBuiltinMcpServerConfig(capability);
      }
    }
  }

  const workspaceServers = await loadWorkspaceMcpServers({
    userEmail: principal.userEmail,
    orgId: principal.orgId,
  });
  for (const [mergedKey, cfg] of Object.entries(workspaceServers)) {
    servers[mergedKey] = cfg;
  }
  await addWorkspaceConnectionMcpServers(servers, principal);

  // Hub-consume: if this app is configured to consume from a remote hub
  // (AGENT_NATIVE_MCP_HUB_URL + AGENT_NATIVE_MCP_HUB_TOKEN), pull its
  // org-scope servers and merge. Hub entries use `hub_<orgId>_<name>` so
  // they never collide with local `org_<orgId>_<name>` rows.
  try {
    const hubServers = principal.orgId
      ? await fetchHubServers(principal.orgId)
      : {};
    for (const [mergedKey, cfg] of Object.entries(hubServers)) {
      servers[mergedKey] = cfg;
    }
  } catch (err: any) {
    console.warn(
      `[mcp-client] hub merge failed: ${err?.message ?? err}. Continuing with local config.`,
    );
  }

  if (Object.keys(servers).length === 0) return null;
  return { servers, source: base?.source ?? "merged" };
}

async function resolveContextForRequest(event: H3Event): Promise<{
  email: string | null;
  orgId: string | null;
  role: string | null;
}> {
  const cached = (event.context as { __mcpPrincipal?: McpRequestPrincipal })
    .__mcpPrincipal;
  if (cached) {
    return {
      email: cached.userEmail,
      orgId: cached.orgId,
      role: cached.role,
    };
  }
  let email: string | null = null;
  try {
    const { getSession } = await import("../server/auth.js");
    const session = await getSession(event);
    email = session?.email ?? null;
  } catch {
    email = null;
  }
  let orgId: string | null = null;
  let role: string | null = null;
  try {
    const ctx = await getOrgContext(event);
    orgId = ctx.orgId;
    role = ctx.role;
    if (!email) email = ctx.email;
  } catch {
    // ignore — no org context
  }
  // No silent `local@localhost` fallback — if `getSession` returns nothing in
  // production (misconfigured deploy, expired token), the caller must reject
  // rather than silently pool every unauthenticated request under one identity.
  return { email, orgId, role };
}

async function reconfigureManager(
  manager: McpClientManager,
  principal: McpPrincipal,
): ReturnType<McpClientManager["reconfigure"]> {
  const merged = await buildMergedConfig(principal);
  return manager.reconfigure(merged);
}

export function mountMcpServersRoutes(
  nitroApp: any,
  manager: McpClientManager | null,
  options: {
    waitUntilReady?: () => Promise<void>;
    resolveManager?: (principal: McpPrincipal) => Promise<McpClientManager>;
    invalidateScope?: (
      scope: RemoteMcpScope,
      scopeId: string,
      keep: McpClientManager,
    ) => Promise<void>;
  } = {},
): void {
  const mountedApps: WeakSet<object> = ((
    globalThis as any
  ).__agentNativeMcpServersMountedApps ??= new WeakSet<object>());
  if (mountedApps.has(nitroApp)) return;
  mountedApps.add(nitroApp);

  mountMcpOAuthRoutes(nitroApp, {
    reconfigure: async ({ scope, scopeId, server, principal }) => {
      const scopedManager = options.resolveManager
        ? await options.resolveManager(principal)
        : manager;
      if (!scopedManager) return false;
      await options.waitUntilReady?.();
      await options.invalidateScope?.(scope, scopeId, scopedManager);
      await reconfigureManager(scopedManager, principal);
      return scopedManager.hasServer(mergedConfigKey(scope, server, scopeId));
    },
  });

  const authenticate = async (
    event: H3Event,
  ): Promise<McpRequestPrincipal | null> => {
    setResponseHeader(event, "Cache-Control", "private, no-store");
    const principal = await resolveMcpPrincipalForEvent(event);
    if (!principal) {
      setResponseStatus(event, 401);
      return null;
    }
    (event.context as { __mcpPrincipal?: McpRequestPrincipal }).__mcpPrincipal =
      principal;
    return principal;
  };
  const resolveManager = async (
    principal: McpRequestPrincipal,
  ): Promise<McpClientManager | null> => {
    await options.waitUntilReady?.();
    if (options.resolveManager) return options.resolveManager(principal);
    return manager;
  };

  try {
    getH3App(nitroApp).use(
      "/_agent-native/mcp/servers",
      defineEventHandler(async (event: H3Event) => {
        const method = getMethod(event);
        const pathname = (event.url?.pathname || "")
          .replace(/^\/+/, "")
          .replace(/\/+$/, "");
        const parts = pathname ? pathname.split("/") : [];

        setResponseHeader(event, "Content-Type", "application/json");

        if (
          method === "GET" &&
          parts.length === 1 &&
          parts[0] === "runtime-config"
        ) {
          return handleRuntimeConfig(event);
        }

        const principal = await authenticate(event);
        if (!principal) return { error: "Authentication required" };
        if (method !== "GET") {
          const refusal = privilegedRequestRefusal(event, principal.userEmail);
          if (refusal) return refusal;
        } else if (refusesPrivilegedOperation(principal.userEmail, event)) {
          // Resolving the manager connects the caller's stored servers, so a
          // shared identity gets the list without connection status.
          if (parts.length === 0) return handleList(event, null);
          setResponseStatus(event, 404);
          return { error: "Not found" };
        }

        if (method === "POST" && parts.length === 1 && parts[0] === "test") {
          return handleTestUrl(event);
        }

        const scopedManager = await resolveManager(principal);
        if (!scopedManager) {
          setResponseStatus(event, 503);
          return { error: "MCP client is not configured" };
        }

        if (parts.length === 0) {
          if (method === "GET") return handleList(event, scopedManager);
          if (method === "POST")
            return handleAdd(
              event,
              scopedManager,
              principal,
              options.invalidateScope,
            );
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }

        if (parts.length === 1 || parts.length === 2) {
          const id = parts[0];
          if (parts.length === 2 && parts[1] === "test" && method === "POST") {
            return handleTestExisting(event, scopedManager, id);
          }
          if (
            parts.length === 2 &&
            parts[1] === "reconnect" &&
            method === "POST"
          ) {
            return handleReconnectExisting(event, scopedManager, id, principal);
          }
          if (parts.length === 1 && method === "DELETE") {
            return handleDelete(
              event,
              scopedManager,
              id,
              principal,
              options.invalidateScope,
            );
          }
        }

        setResponseStatus(event, 404);
        return { error: "Not found" };
      }),
    );
    getH3App(nitroApp).use(
      "/_agent-native/mcp/builtin",
      defineEventHandler(async (event: H3Event) => {
        const method = getMethod(event);
        const pathname = (event.url?.pathname || "")
          .replace(/^\/+/, "")
          .replace(/\/+$/, "");
        const parts = pathname ? pathname.split("/") : [];

        setResponseHeader(event, "Content-Type", "application/json");
        const principal = await authenticate(event);
        if (!principal) return { error: "Authentication required" };
        if (method !== "GET") {
          const refusal = privilegedRequestRefusal(event, principal.userEmail);
          if (refusal) return refusal;
        } else if (refusesPrivilegedOperation(principal.userEmail, event)) {
          if (parts.length === 0) return handleBuiltinList(event, null);
          setResponseStatus(event, 404);
          return { error: "Not found" };
        }
        const scopedManager = await resolveManager(principal);
        if (!scopedManager) {
          setResponseStatus(event, 503);
          return { error: "MCP client is not configured" };
        }
        if (parts.length === 0) {
          if (method === "GET") return handleBuiltinList(event, scopedManager);
          if (method === "POST")
            return handleBuiltinUpdate(
              event,
              scopedManager,
              principal,
              options.invalidateScope,
            );
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }

        setResponseStatus(event, 404);
        return { error: "Not found" };
      }),
    );
    getH3App(nitroApp).use(
      "/_agent-native/mcp/apps",
      defineEventHandler(async (event: H3Event) => {
        const method = getMethod(event);
        const pathname = (event.url?.pathname || "")
          .replace(/^\/+/, "")
          .replace(/\/+$/, "");
        const parts = pathname ? pathname.split("/") : [];

        setResponseHeader(event, "Content-Type", "application/json");
        if (method !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }

        const principal = await authenticate(event);
        if (!principal) return { error: "Authentication required" };
        const route = parts.length === 1 ? parts[0] : undefined;
        // Resolving the manager connects the principal's stored servers.
        if (
          route === "call-tool" ||
          route === "list-tools" ||
          route === "read-resource"
        ) {
          const refusal = privilegedRequestRefusal(event, principal.userEmail);
          if (refusal) return refusal;
        }
        const scopedManager = await resolveManager(principal);
        if (!scopedManager) {
          setResponseStatus(event, 503);
          return { error: "MCP client is not configured" };
        }

        if (route === "call-tool") {
          return handleMcpAppCallTool(event, scopedManager);
        }
        if (route === "list-tools") {
          return handleMcpAppListTools(event, scopedManager);
        }
        if (route === "read-resource") {
          return handleMcpAppReadResource(event, scopedManager);
        }

        setResponseStatus(event, 404);
        return { error: "Not found" };
      }),
    );
  } catch (err: any) {
    console.warn(
      `[mcp-client] Failed to mount MCP routes: ${err?.message ?? err}`,
    );
  }
}

async function withMcpAppRequestContext<T>(
  event: H3Event,
  fn: (context: ActionRunContext) => Promise<T>,
): Promise<T | { error: string }> {
  const { email, orgId } = await resolveContextForRequest(event);
  if (!email) {
    setResponseStatus(event, 401);
    return { error: "Authentication required" };
  }
  const context = {
    caller: "frontend",
    userEmail: email,
    orgId: orgId ?? null,
  } satisfies ActionRunContext;
  return runWithRequestContext(
    {
      userEmail: email ?? undefined,
      orgId: orgId ?? undefined,
    },
    () => fn(context),
  ) as Promise<T>;
}

function serverHasVisibleTools(
  manager: McpClientManager,
  serverId: string,
): boolean {
  return manager
    .getToolsForServer(serverId)
    .some(
      (tool) =>
        isMcpToolAllowedForRequest(tool.name) && isVisibleToMcpApp(tool),
    );
}

function normalizeSameServerToolName(
  serverId: string,
  rawName: unknown,
): string | null {
  if (typeof rawName !== "string" || !rawName.trim()) return null;
  const name = rawName.trim();
  const parsed = parseMcpToolName(name);
  if (!parsed) return name;
  if (parsed.serverId !== serverId) return null;
  return parsed.toolName;
}

function isVisibleToMcpApp(tool: McpTool): boolean {
  try {
    return !isToolVisibilityModelOnly(tool.raw as any);
  } catch {
    return true;
  }
}

function mcpToolForClient(tool: McpTool) {
  return {
    name: tool.originalName,
    ...(tool.title ? { title: tool.title } : {}),
    description: tool.description,
    inputSchema: tool.inputSchema,
    ...(tool.outputSchema ? { outputSchema: tool.outputSchema } : {}),
    ...(tool.annotations ? { annotations: tool.annotations } : {}),
    ...(tool._meta ? { _meta: tool._meta } : {}),
  };
}

function mcpAppCallableTool(
  manager: McpClientManager,
  serverId: string,
  originalToolName: string,
): McpTool | null {
  const prefixedName = buildMcpToolName(serverId, originalToolName);
  const tool =
    manager
      .getToolsForServer(serverId)
      .find(
        (candidate) =>
          candidate.name === prefixedName ||
          candidate.originalName === originalToolName,
      ) ?? null;
  if (!tool) return null;
  if (!isMcpToolAllowedForRequest(tool.name) || !isVisibleToMcpApp(tool)) {
    return null;
  }
  return tool;
}

async function handleMcpAppCallTool(event: H3Event, manager: McpClientManager) {
  const body = (await readBody(event).catch(() => ({}))) as {
    serverId?: unknown;
    toolName?: unknown;
    arguments?: unknown;
  };
  const serverId = typeof body.serverId === "string" ? body.serverId : "";
  const originalToolName = normalizeSameServerToolName(serverId, body.toolName);
  if (!serverId || !originalToolName) {
    setResponseStatus(event, 400);
    return { error: "serverId and same-server toolName are required" };
  }

  return withMcpAppRequestContext(event, async (context) => {
    const tool = mcpAppCallableTool(manager, serverId, originalToolName);
    if (!tool) {
      setResponseStatus(event, 403);
      return { error: "MCP tool is not available in this request scope" };
    }
    try {
      return await manager.callTool(
        tool.name,
        body.arguments && typeof body.arguments === "object"
          ? (body.arguments as Record<string, unknown>)
          : {},
        { context },
      );
    } catch (err: any) {
      setResponseStatus(event, err?.statusCode === 403 ? 403 : 400);
      return { error: err?.message ?? "MCP tool call failed" };
    }
  });
}

async function handleMcpAppListTools(
  event: H3Event,
  manager: McpClientManager,
) {
  const body = (await readBody(event).catch(() => ({}))) as {
    serverId?: unknown;
  };
  const serverId = typeof body.serverId === "string" ? body.serverId : "";
  if (!serverId) {
    setResponseStatus(event, 400);
    return { error: "serverId is required" };
  }
  return withMcpAppRequestContext(event, async () => {
    if (
      !manager.hasServer(serverId) ||
      !serverHasVisibleTools(manager, serverId)
    ) {
      setResponseStatus(event, 403);
      return { error: "MCP server is not available in this request scope" };
    }
    return {
      tools: manager
        .getToolsForServer(serverId)
        .filter((tool) => isMcpToolAllowedForRequest(tool.name))
        .filter(isVisibleToMcpApp)
        .map(mcpToolForClient),
    };
  });
}

async function handleMcpAppReadResource(
  event: H3Event,
  manager: McpClientManager,
) {
  const body = (await readBody(event).catch(() => ({}))) as {
    serverId?: unknown;
    uri?: unknown;
  };
  const serverId = typeof body.serverId === "string" ? body.serverId : "";
  const uri = typeof body.uri === "string" ? body.uri : "";
  if (!serverId || !uri.startsWith("ui://")) {
    setResponseStatus(event, 400);
    return { error: "serverId and ui:// uri are required" };
  }
  return withMcpAppRequestContext(event, async () => {
    if (
      !manager.hasServer(serverId) ||
      !serverHasVisibleTools(manager, serverId)
    ) {
      setResponseStatus(event, 403);
      return { error: "MCP server is not available in this request scope" };
    }
    try {
      return await manager.readResource(serverId, uri);
    } catch (err: any) {
      setResponseStatus(event, 400);
      return { error: err?.message ?? "MCP resource read failed" };
    }
  });
}

async function handleBuiltinList(
  event: H3Event,
  manager: McpClientManager | null,
): Promise<{
  capabilities: ClientBuiltinCapability[];
  user: { enabledIds: BuiltinMcpCapabilityId[] };
  org: {
    enabledIds: BuiltinMcpCapabilityId[];
    orgId: string | null;
    role: string | null;
  };
}> {
  const { email, orgId, role } = await resolveContextForRequest(event);
  const supported = areBuiltinMcpCapabilitiesSupported();
  const userEnabled =
    supported && email
      ? await listEnabledBuiltinMcpCapabilities("user", email)
      : [];
  const orgEnabled =
    supported && orgId
      ? await listEnabledBuiltinMcpCapabilities("org", orgId)
      : [];

  return {
    capabilities: (supported ? BUILTIN_MCP_CAPABILITIES : []).map(
      (capability) => {
        const available = isBuiltinMcpCapabilityAvailable(capability);
        const userMergedId = email
          ? builtinMergedConfigKey("user", capability, email)
          : undefined;
        const orgMergedId = orgId
          ? builtinMergedConfigKey("org", capability, orgId)
          : undefined;
        return {
          id: capability.id,
          serverId: capability.serverId,
          name: capability.name,
          description: capability.description,
          command: capability.command,
          args: capability.args,
          exclusiveGroup: capability.exclusiveGroup,
          available,
          unavailableReason: available
            ? undefined
            : `Only available on ${capability.platforms?.join(", ")}`,
          notes: capability.notes,
          enabled: {
            user: userEnabled.includes(capability.id),
            org: orgEnabled.includes(capability.id),
          },
          mergedIds: {
            user: userMergedId,
            org: orgMergedId,
          },
          status: {
            user:
              userMergedId && userEnabled.includes(capability.id)
                ? statusFor(manager, userMergedId)
                : undefined,
            org:
              orgMergedId && orgEnabled.includes(capability.id)
                ? statusFor(manager, orgMergedId)
                : undefined,
          },
        };
      },
    ),
    user: { enabledIds: userEnabled },
    org: { enabledIds: orgEnabled, orgId, role },
  };
}

async function handleBuiltinUpdate(
  event: H3Event,
  manager: McpClientManager,
  principal: McpPrincipal,
  invalidateScope?: (
    scope: RemoteMcpScope,
    scopeId: string,
    keep: McpClientManager,
  ) => Promise<void>,
) {
  if (!areBuiltinMcpCapabilitiesSupported()) {
    setResponseStatus(event, 400);
    return {
      error:
        "Built-in local MCP capabilities are only available in local development.",
    };
  }

  const body = (await readBody(event).catch(() => ({}))) as {
    scope?: unknown;
    enabledIds?: unknown;
    id?: unknown;
    enabled?: unknown;
  };
  const scope =
    body.scope === "org" ? "org" : body.scope === "user" ? "user" : null;
  if (!scope) {
    setResponseStatus(event, 400);
    return { error: 'scope must be "user" or "org"' };
  }

  const { email, orgId, role } = await resolveContextForRequest(event);
  let scopeId: string | null = null;
  if (scope === "user") {
    scopeId = email;
  } else {
    if (!orgId) {
      setResponseStatus(event, 400);
      return {
        error:
          "You must belong to an organization to change org-scope built-ins",
      };
    }
    if (role !== "owner" && role !== "admin") {
      setResponseStatus(event, 403);
      return {
        error: "Only owners and admins can change org-scope MCP built-ins",
      };
    }
    scopeId = orgId;
  }
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: "Authentication required" };
  }

  if (Array.isArray(body.enabledIds)) {
    for (const rawId of body.enabledIds) {
      const error = validateBuiltinCapabilityForEnable(String(rawId));
      if (error) {
        setResponseStatus(event, 400);
        return { error };
      }
    }
    await setEnabledBuiltinMcpCapabilities(
      scope,
      scopeId,
      body.enabledIds.map(String),
    );
  } else if (typeof body.id === "string" && typeof body.enabled === "boolean") {
    if (body.enabled) {
      const error = validateBuiltinCapabilityForEnable(body.id);
      if (error) {
        setResponseStatus(event, 400);
        return { error };
      }
    } else if (!getBuiltinMcpCapability(body.id)) {
      setResponseStatus(event, 400);
      return { error: `Unknown built-in MCP capability "${body.id}"` };
    }
    const result = await setBuiltinMcpCapabilityEnabled(
      scope,
      scopeId,
      body.id,
      body.enabled,
    );
    if (!result) {
      setResponseStatus(event, 400);
      return { error: `Unknown built-in MCP capability "${body.id}"` };
    }
  } else {
    setResponseStatus(event, 400);
    return { error: "Provide enabledIds or id + enabled" };
  }

  await invalidateScope?.(scope, scopeId, manager);
  await reconfigureManager(manager, principal);
  return handleBuiltinList(event, manager);
}

function validateBuiltinCapabilityForEnable(id: string): string | null {
  const capability = getBuiltinMcpCapability(id);
  if (!capability) return `Unknown built-in MCP capability "${id}"`;
  if (!listSupportedBuiltinMcpCapabilities().includes(capability)) {
    if (!areBuiltinMcpCapabilitiesSupported()) {
      return "Built-in local MCP capabilities are only available in local development.";
    }
    return `${capability.name} is only available on ${capability.platforms?.join(", ")}`;
  }
  return null;
}

async function handleList(
  event: H3Event,
  manager: McpClientManager | null,
): Promise<{
  user: ClientServer[];
  org: ClientServer[];
  orgId: string | null;
  role: string | null;
}> {
  const { email, orgId, role } = await resolveContextForRequest(event);
  const [userServers, orgServers] = await Promise.all([
    email ? listRemoteServers("user", email) : [],
    orgId ? listRemoteServers("org", orgId) : [],
  ]);
  return {
    user: userServers.map((s) =>
      projectForClient(
        s,
        "user",
        email ?? "",
        statusFor(manager, mergedConfigKey("user", s, email ?? "")),
        true,
      ),
    ),
    org: orgServers.map((s) =>
      projectForClient(
        s,
        "org",
        orgId ?? "",
        statusFor(manager, mergedConfigKey("org", s, orgId ?? "")),
        canSeeOrgServerUrls(role),
      ),
    ),
    orgId,
    role,
  };
}

function handleRuntimeConfig(event: H3Event): { error: string } {
  setResponseStatus(event, 410);
  return {
    error:
      "Cleartext MCP runtime config requires a desktop capability broker and is not available over session-authenticated HTTP.",
  };
}

async function handleAdd(
  event: H3Event,
  manager: McpClientManager,
  principal: McpPrincipal,
  invalidateScope?: (
    scope: RemoteMcpScope,
    scopeId: string,
    keep: McpClientManager,
  ) => Promise<void>,
) {
  const body = (await readBody(event).catch(() => ({}))) as {
    scope?: unknown;
    name?: unknown;
    url?: unknown;
    headers?: unknown;
    description?: unknown;
  };
  const scope =
    body.scope === "org" ? "org" : body.scope === "user" ? "user" : null;
  if (!scope) {
    setResponseStatus(event, 400);
    return { error: 'scope must be "user" or "org"' };
  }
  const name = typeof body.name === "string" ? body.name : "";
  const url = typeof body.url === "string" ? body.url : "";
  if (!name.trim() || !url.trim()) {
    setResponseStatus(event, 400);
    return { error: "name and url are required" };
  }
  const headers = normalizeHeaders(body.headers);
  const description =
    typeof body.description === "string" ? body.description : undefined;

  const { email, orgId, role } = await resolveContextForRequest(event);

  let scopeId: string | null = null;
  if (scope === "user") {
    scopeId = email;
  } else {
    if (!orgId) {
      setResponseStatus(event, 400);
      return {
        error: "You must belong to an organization to add an org-scope server",
      };
    }
    if (role !== "owner" && role !== "admin") {
      setResponseStatus(event, 403);
      return { error: "Only owners and admins can add org-scope MCP servers" };
    }
    scopeId = orgId;
  }
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: "Authentication required" };
  }

  const result = await addRemoteServer(scope, scopeId, {
    name,
    url,
    headers,
    description,
  });
  if (result.ok !== true) {
    setResponseStatus(event, 400);
    return { error: result.error };
  }

  await invalidateScope?.(scope, scopeId, manager);
  await reconfigureManager(manager, principal);
  const mergedId = mergedConfigKey(scope, result.server, scopeId);
  return {
    ok: true,
    server: projectForClient(
      result.server,
      scope,
      scopeId,
      statusFor(manager, mergedId),
      true,
    ),
  };
}

async function handleDelete(
  event: H3Event,
  manager: McpClientManager,
  id: string,
  principal: McpPrincipal,
  invalidateScope?: (
    scope: RemoteMcpScope,
    scopeId: string,
    keep: McpClientManager,
  ) => Promise<void>,
) {
  const scope = getQuery(event).scope;
  const parsedScope =
    scope === "org" ? "org" : scope === "user" ? "user" : null;
  if (!parsedScope) {
    setResponseStatus(event, 400);
    return { error: 'scope query param must be "user" or "org"' };
  }
  const { email, orgId, role } = await resolveContextForRequest(event);

  let scopeId: string | null = null;
  if (parsedScope === "user") {
    scopeId = email;
  } else {
    if (!orgId) {
      setResponseStatus(event, 400);
      return { error: "No active organization" };
    }
    if (role !== "owner" && role !== "admin") {
      setResponseStatus(event, 403);
      return {
        error: "Only owners and admins can remove org-scope MCP servers",
      };
    }
    scopeId = orgId;
  }
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: "Authentication required" };
  }

  const removed = await removeRemoteServer(parsedScope, scopeId, id);
  if (!removed) {
    setResponseStatus(event, 404);
    return { error: "Server not found" };
  }
  await invalidateScope?.(parsedScope, scopeId, manager);
  await reconfigureManager(manager, principal);
  return { ok: true };
}

async function handleTestUrl(event: H3Event) {
  const { email, orgId } = await resolveContextForRequest(event);
  if (!email && !orgId) {
    setResponseStatus(event, 401);
    return { error: "Authentication required" };
  }

  const body = (await readBody(event).catch(() => ({}))) as {
    url?: unknown;
    headers?: unknown;
  };
  const url = typeof body.url === "string" ? body.url : "";
  const check = validateRemoteUrl(url);
  if (!check.ok) {
    setResponseStatus(event, 400);
    return { ok: false, error: check.error };
  }
  const headers = normalizeHeaders(body.headers);
  const result = await tryConnect(check.url!.toString(), headers);
  if (result.ok !== true) {
    setResponseStatus(event, 400);
    return { ok: false, error: result.error };
  }
  return { ok: true, toolCount: result.toolCount, tools: result.tools };
}

async function handleTestExisting(
  event: H3Event,
  _manager: McpClientManager,
  id: string,
) {
  const scope = getQuery(event).scope;
  const parsedScope =
    scope === "org" ? "org" : scope === "user" ? "user" : null;
  if (!parsedScope) {
    setResponseStatus(event, 400);
    return { error: 'scope query param must be "user" or "org"' };
  }
  const { email, orgId } = await resolveContextForRequest(event);
  const scopeId = parsedScope === "user" ? email : orgId;
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: "Authentication required" };
  }
  const list = await listRemoteServers(parsedScope, scopeId);
  const server = list.find((s) => s.id === id);
  if (!server) {
    setResponseStatus(event, 404);
    return { error: "Server not found" };
  }
  let config: Awaited<ReturnType<typeof toHttpServerConfigAsync>>;
  try {
    config = await toHttpServerConfigAsync(parsedScope, scopeId, server);
  } catch (error) {
    if (error instanceof InvalidMcpHeaderConfigurationError) {
      setResponseStatus(event, 400);
      return {
        ok: false,
        error: error.message,
        errorCode: error.code,
      };
    }
    if (error instanceof AppSecretDecryptionError) {
      setResponseStatus(event, 503);
      return {
        ok: false,
        error:
          "A saved MCP server credential could not be read. Retry or replace it before testing.",
        errorCode: error.errorCode,
      };
    }
    if (error instanceof McpHeaderSecretUnavailableError) {
      setResponseStatus(event, 503);
      return {
        ok: false,
        error: error.message,
        errorCode: error.code,
      };
    }
    throw error;
  }
  const result = await tryConnect(server.url, config.headers);
  if (result.ok !== true) {
    setResponseStatus(event, 400);
    return { ok: false, error: result.error };
  }
  return { ok: true, toolCount: result.toolCount, tools: result.tools };
}

async function handleReconnectExisting(
  event: H3Event,
  manager: McpClientManager,
  id: string,
  principal: McpPrincipal,
) {
  const scope = getQuery(event).scope;
  const parsedScope =
    scope === "org" ? "org" : scope === "user" ? "user" : null;
  if (!parsedScope) {
    setResponseStatus(event, 400);
    return { error: 'scope query param must be "user" or "org"' };
  }
  const { email, orgId, role } = await resolveContextForRequest(event);

  let scopeId: string | null = null;
  if (parsedScope === "user") {
    scopeId = email;
  } else {
    scopeId = orgId;
  }
  if (!scopeId) {
    setResponseStatus(event, 401);
    return { error: "Authentication required" };
  }

  const list = await listRemoteServers(parsedScope, scopeId);
  const server = list.find((s) => s.id === id);
  if (!server) {
    setResponseStatus(event, 404);
    return { error: "Server not found" };
  }

  const { unchanged } = await reconfigureManager(manager, principal);
  const mergedId = mergedConfigKey(parsedScope, server, scopeId);
  // Reconfiguring leaves a connected server alone, so its held-back tools are
  // only checked again by listing them over the same connection.
  if (unchanged.includes(mergedId)) {
    try {
      await manager.refreshTools(mergedId);
    } catch (error) {
      // A list refused over HTTP, as a revoked grant's 401 is, drops the
      // connection the way a refused connect does. Its status, answered below
      // like any reconnect that failed, is what offers OAuth again.
      if (statusFor(manager, mergedId).state === "connected") {
        setResponseStatus(event, 502);
        return { ok: false, error: formatMcpConnectError(error) };
      }
    }
  }
  const status = reconnectStatusForClient(manager, mergedId);
  const projected = projectForClient(
    server,
    parsedScope,
    scopeId,
    status,
    parsedScope === "user" || canSeeOrgServerUrls(role),
  );
  return {
    ok: true,
    server: projected,
  };
}

async function tryConnect(
  url: string,
  headers?: Record<string, string>,
): Promise<
  | { ok: true; toolCount: number; tools: string[] }
  | { ok: false; error: string }
> {
  try {
    const { Client, StreamableHTTPClientTransport } =
      await import("@modelcontextprotocol/client");
    const requestInit: Record<string, unknown> = {};
    if (headers && Object.keys(headers).length > 0) {
      requestInit.headers = headers;
    }
    const transport = new StreamableHTTPClientTransport(new URL(url), {
      requestInit,
      fetch: (input, init) =>
        fetchMcpOriginBound(input, init, new URL(url).origin),
    });
    const client = new Client(
      { name: "agent-native-mcp-client-test", version: "1.0.0" },
      {
        capabilities: {},
        versionNegotiation: { mode: "auto" },
      },
    );
    try {
      await client.connect(transport);
      const listed = await client.listTools();
      const names = ((listed?.tools ?? []) as Array<{ name: string }>).map(
        (t) => t.name,
      );
      return { ok: true, toolCount: names.length, tools: names };
    } finally {
      try {
        await client.close();
      } catch {}
      try {
        await transport.close();
      } catch {}
    }
  } catch (err: any) {
    return { ok: false, error: formatMcpConnectError(err) };
  }
}

function normalizeHeaders(input: unknown): Record<string, string> | undefined {
  if (!input || typeof input !== "object") return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (typeof k !== "string" || !k.trim()) continue;
    if (typeof v !== "string") continue;
    out[k.trim()] = v;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
