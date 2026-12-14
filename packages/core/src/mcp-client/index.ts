export {
  loadMcpConfig,
  autoDetectMcpConfig,
  type McpConfig,
  type McpServerConfig,
} from "./config.js";

export {
  McpClientManager,
  isToolCallReplayable,
  mcpToolCallWasNotSent,
  buildMcpToolName,
  parseMcpToolName,
  MCP_TOOL_PREFIX,
  type McpTool,
  type McpToolCallOptions,
  type McpToolAuthorizationResolver,
  type McpClientManagerOptions,
} from "./manager.js";

export {
  disconnectT3Code,
  getT3CodeConnection,
  getT3CodeStatus,
  t3CodeAgentName,
  t3CodeAgentsFromCapabilities,
  t3CodeThreadAgent,
  toT3CodeThread,
  withT3Code,
  T3CodeNotConnectedError,
  T3CodeReconnectRequiredError,
  T3CodeToolError,
  T3CodeUnreachableError,
  type T3CodeAgent,
  type T3CodeAgentKind,
  type T3CodeCall,
  type T3CodeStatus,
  type T3CodeThread,
} from "./t3-code.js";

export {
  isMcpToolCallReplayRefusedError,
  isMcpTransportDisconnectError,
  McpToolCallReplayRefusedError,
  type McpToolCallDisconnectReason,
  type McpToolCallReplayRefusedErrorInit,
} from "./errors.js";

export {
  MCP_SKILLS_EXTENSION_ID,
  McpSkillError,
  capabilitiesAdvertiseSkills,
  computeSha256Digest,
  extractVerifiedSkillResource,
  mcpSkillEntrySchema,
  mcpSkillGetResultSchema,
  mcpSkillListResultSchema,
  mcpSkillResourceEntrySchema,
  normalizeSha256Digest,
  parseSkillGetResult,
  parseSkillListResult,
  parseSkillUri,
  verifySkillResourceDigest,
  type McpSkillEntry,
  type McpSkillErrorCode,
  type McpSkillGetResult,
  type McpSkillListOptions,
  type McpSkillListResult,
  type McpSkillReadOptions,
  type McpSkillResourceContent,
  type McpSkillResourceEntry,
  type ParsedSkillUri,
} from "./skills.js";

export {
  listRemoteServers,
  addRemoteServer,
  addOAuthRemoteServer,
  addFirstPartyRemoteServer,
  isFirstPartyRemoteEndpointTrusted,
  removeRemoteServer,
  validateRemoteUrl,
  normalizeServerName,
  mergedConfigKey,
  parseMergedKey,
  hashEmail,
  toHttpServerConfig,
  toHttpServerConfigAsync,
  materializeHeaders,
  type RemoteMcpScope,
  type StoredRemoteMcpServer,
} from "./remote-store.js";

export {
  findConnectedMcpServersForProvider,
  type ConnectedMcpProviderResult,
  type ConnectedMcpProviderServer,
} from "./provider-connections.js";

export {
  finishMcpOAuthAuthorization,
  getMcpOAuthAccessToken,
  readMcpOAuthCredentials,
  saveMcpOAuthCredentials,
  startMcpOAuthAuthorization,
  type McpOAuthCallbackResult,
  type McpOAuthCredentialBundle,
  type McpOAuthDiscoveryState,
  type McpOAuthProviderOptions,
  type McpOAuthStartResult,
} from "./oauth-client.js";

export {
  readMcpOAuthFlowCookiePayload,
  type McpOAuthFlowCookieReadResult,
} from "./oauth-flow-cookie.js";

export {
  areBuiltinMcpCapabilitiesSupported,
  BUILTIN_MCP_CAPABILITIES,
  getBuiltinMcpCapability,
  isBuiltinMcpCapabilityAvailable,
  listSupportedBuiltinMcpCapabilities,
  normalizeBuiltinMcpCapabilityIds,
  toBuiltinMcpServerConfig,
  type BuiltinMcpCapability,
  type BuiltinMcpCapabilityId,
} from "./builtin-capabilities.js";

export {
  builtinMcpCapabilitiesSettingsKey,
  listEnabledBuiltinMcpCapabilities,
  setEnabledBuiltinMcpCapabilities,
  setBuiltinMcpCapabilityEnabled,
  type StoredBuiltinMcpCapabilities,
} from "./builtin-store.js";

export {
  mountMcpServersRoutes,
  buildMergedConfig,
  builtinMergedConfigKey,
  McpConfigUnreadableError,
  type ClientBuiltinCapability,
} from "./routes.js";

export {
  mountMcpHubRoutes,
  listHubServers,
  getHubStatus,
  isHubServeEnabled,
  isHubConsumeEnabled,
  type HubServerRecord,
  type HubServersResponse,
} from "./hub-routes.js";

export { fetchHubServers } from "./hub-client.js";

export { isMcpToolAllowedForRequest } from "./visibility.js";
export {
  callMcpTool,
  listVisibleMcpTools,
  McpAppApiError,
  type AppMcpTool,
  type CallMcpToolOptions,
  type ListVisibleMcpToolsOptions,
} from "./app-api.js";
import { isMcpToolAllowedForRequest } from "./visibility.js";
export {
  classifyMcpToolCall,
  evaluateMcpToolCallPolicy,
  type McpToolCallClassification,
  type McpToolEffect,
  type McpToolFamily,
  type McpToolInvocationPolicy,
  type McpToolPolicyDecision,
} from "./tool-policy.js";
export {
  configureScreenMemory,
  queryScreenMemoryForAgent,
  queryScreenMemoryContext,
  readScreenMemoryStatus,
  type ScreenMemoryConfig,
  type ScreenMemoryAgentQueryResult,
  type ScreenMemoryContextItem,
  type ScreenMemoryCoverageGap,
  type ScreenMemoryEvidenceItem,
  type ScreenMemoryEvidenceSourceType,
  type ScreenMemoryQueryResult,
  type ScreenMemoryRetrievalCoverage,
  type ScreenMemorySegmentReference,
  type ScreenMemoryStatus,
  type ScreenMemoryTimeRange,
  type ScreenMemoryTruncation,
} from "./screen-memory-local.js";
export {
  MCP_ACTION_RESULT_MARKER,
  isMcpActionResult,
  type AgentMcpAppPayload,
  type AgentMcpAppResourceContent,
  type McpActionResult,
} from "./app-result.js";
import {
  getToolUiResourceUri,
  isToolVisibilityAppOnly,
  isToolVisibilityModelOnly,
} from "@modelcontextprotocol/ext-apps/app-bridge";

import {
  MCP_APP_MIME_TYPE,
  type ActionAuthorize,
  type ActionMcpToolAnnotations,
  type ActionRunContext,
} from "../action.js";
import type { EngineToolResultImagePart } from "../agent/engine/types.js";
import type { ActionEntry } from "../agent/production-agent.js";
import { normalizeToolResultImages } from "../agent/tool-result-images.js";
import {
  MCP_ACTION_RESULT_MARKER,
  toolForMcpAppPayload,
  type AgentMcpAppPayload,
  type AgentMcpAppResourceContent,
  type McpActionResult,
} from "./app-result.js";
import type { McpClientManager, McpTool } from "./manager.js";
import {
  evaluateMcpToolCallPolicy,
  type McpToolInvocationPolicy,
} from "./tool-policy.js";

export interface McpActionEntryResolution extends Partial<
  Pick<ActionEntry, "needsApproval" | "allowPersistentApproval">
> {
  /** Authorization checked on every invocation immediately before the remote call. */
  authorize?: ActionAuthorize<Record<string, unknown>>;
}

export interface McpActionEntryOptions {
  invocationPolicy?: McpToolInvocationPolicy;
  toolNames?: readonly string[];
  resolveActionEntry?: (tool: McpTool) => McpActionEntryResolution | undefined;
}

export function mcpToolsToActionEntries(
  manager: McpClientManager,
  options: McpActionEntryOptions = {},
): Record<string, ActionEntry> {
  const entries: Record<string, ActionEntry> = {};
  const selectedToolNames = options.toolNames
    ? new Set(options.toolNames)
    : undefined;
  for (const tool of manager.getTools().filter(isVisibleToModel)) {
    if (selectedToolNames && !selectedToolNames.has(tool.name)) continue;
    entries[tool.name] = mcpToolToActionEntry(manager, tool, options);
  }
  return entries;
}

export function syncMcpActionEntries(
  manager: McpClientManager,
  target: Record<string, ActionEntry>,
  options: McpActionEntryOptions = {},
): void {
  const current = new Set<string>();
  for (const tool of manager.getTools().filter(isVisibleToModel)) {
    current.add(tool.name);
    target[tool.name] = mcpToolToActionEntry(manager, tool, options);
  }
  for (const key of Object.keys(target)) {
    if (key.startsWith("mcp__") && !current.has(key)) {
      delete target[key];
    }
  }
}

/**
 * The upstream server's hints, so `tool-search` marks a destructive tool
 * whatever it is called. Hints the server leaves out take the MCP spec's
 * defaults: "destructiveHint: If true, the tool may perform destructive
 * updates to its environment. ... Default: true", meaningful only when the
 * tool is not read-only. Our own actions do not get this default.
 */
function upstreamMcpAnnotations(tool: McpTool): {
  mcpAnnotations: ActionMcpToolAnnotations;
} {
  const hints = tool.annotations ?? {};
  const readOnlyHint = hints.readOnlyHint === true;
  return {
    mcpAnnotations: {
      readOnlyHint,
      destructiveHint: !readOnlyHint && hints.destructiveHint !== false,
      openWorldHint: hints.openWorldHint !== false,
      ...(typeof hints.idempotentHint === "boolean"
        ? { idempotentHint: hints.idempotentHint }
        : {}),
    },
  };
}

function mcpToolToActionEntry(
  manager: McpClientManager,
  tool: McpTool,
  options: McpActionEntryOptions = {},
): ActionEntry {
  const { authorize, ...resolvedEntry } =
    options.resolveActionEntry?.(tool) ?? {};
  return {
    tool: {
      description: tool.description,
      parameters: tool.inputSchema as any,
    },
    http: false,
    fromMcpServer: true,
    planMode: {
      effect: (args) =>
        evaluateMcpToolCallPolicy({ mode: "read-only" }, tool, args).effect,
      description:
        "Plan mode allows MCP calls classified as read-only from annotations, operation names, and runtime arguments.",
    },
    ...(tool.annotations?.readOnlyHint === true ? { readOnly: true } : {}),
    ...upstreamMcpAnnotations(tool),
    ...resolvedEntry,
    run: async (args: Record<string, unknown>, context?: ActionRunContext) => {
      // Defense-in-depth: even if a cross-scope MCP tool somehow makes it
      // into the LLM's visible tool list, reject invocation here so we never
      // execute a user's credentials on behalf of another user.
      if (!isMcpToolAllowedForRequest(tool.name)) {
        return buildMcpErrorActionResult(
          tool,
          args,
          `Error: MCP tool ${tool.name} is not available in the current request scope.`,
        );
      }
      if (options.invocationPolicy) {
        const decision = evaluateMcpToolCallPolicy(
          options.invocationPolicy,
          tool,
          args,
        );
        if (!decision.allowed) {
          return buildMcpErrorActionResult(
            tool,
            args,
            `Error: MCP tool ${tool.name} is unavailable in read-only mode: ${decision.reason}.`,
          );
        }
      }
      try {
        const result = await manager.callTool(tool.name, args, {
          context,
          authorize,
        });
        return await buildMcpActionResult(manager, tool, args, result);
      } catch (err: any) {
        if (err?.statusCode === 403) {
          throw err;
        }
        return buildMcpErrorActionResult(
          tool,
          args,
          `Error calling MCP tool ${tool.name}: ${err?.message ?? err}`,
        );
      }
    },
  };
}

function isVisibleToModel(tool: McpTool): boolean {
  try {
    return !isToolVisibilityAppOnly(tool.raw as any);
  } catch {
    return true;
  }
}

export function isVisibleToMcpApp(tool: McpTool): boolean {
  try {
    return !isToolVisibilityModelOnly(tool.raw as any);
  } catch {
    return true;
  }
}

export function flattenMcpToolResult(
  result: unknown,
  options: { preferStructuredContent?: boolean } = {},
): string {
  if (
    result &&
    typeof result === "object" &&
    Array.isArray((result as any).content)
  ) {
    const parts = (result as any).content as Array<Record<string, any>>;
    const text = parts.map(formatMcpContentPart).join("\n");
    const structuredContent = (result as any).structuredContent;
    if (
      !(result as any).isError &&
      options.preferStructuredContent &&
      structuredContent !== null &&
      typeof structuredContent === "object" &&
      !Array.isArray(structuredContent)
    ) {
      const structuredText = JSON.stringify(structuredContent, null, 2);
      if (structuredText !== undefined) {
        const supplemental = parts
          .filter((part) => part?.type !== "text")
          .map(formatMcpContentPart)
          .join("\n");
        return supplemental
          ? `${structuredText}\n${supplemental}`
          : structuredText;
      }
    }

    const fallback =
      text ||
      (hasStructuredContent(result)
        ? JSON.stringify((result as any).structuredContent, null, 2)
        : "(no output)");
    if ((result as any).isError) return `Error: ${fallback}`;
    return fallback;
  }
  return typeof result === "string" ? result : (JSON.stringify(result) ?? "");
}

function formatMcpContentPart(part: Record<string, any>): string {
  if (part?.type === "text" && typeof part.text === "string") {
    return part.text;
  }
  if (part?.type === "image") {
    return `[image: ${part?.mimeType ?? "unknown"}]`;
  }
  if (part?.type === "resource") {
    const resource = part.resource ?? {};
    const uri = typeof resource.uri === "string" ? ` ${resource.uri}` : "";
    return `[resource: ${resource.mimeType ?? "unknown"}${uri}]`;
  }
  if (part?.type === "resource_link") {
    const uri = typeof part.uri === "string" ? ` ${part.uri}` : "";
    return `[resource: ${part.mimeType ?? "unknown"}${uri}]`;
  }
  return JSON.stringify(part);
}

function hasStructuredContent(result: unknown): boolean {
  return (
    !!result &&
    typeof result === "object" &&
    Object.prototype.hasOwnProperty.call(result, "structuredContent")
  );
}

export function extractMcpToolResultImages(
  result: unknown,
): EngineToolResultImagePart[] {
  if (
    !result ||
    typeof result !== "object" ||
    !Array.isArray((result as any).content) ||
    (result as any).isError
  ) {
    return [];
  }
  const candidates = ((result as any).content as Array<Record<string, any>>)
    .filter((part) => part?.type === "image" && typeof part.data === "string")
    .map((part) => ({
      data: part.data as string,
      mediaType: typeof part.mimeType === "string" ? part.mimeType : undefined,
    }));
  return normalizeToolResultImages(candidates).images;
}

async function buildMcpActionResult(
  manager: McpClientManager,
  tool: McpTool,
  input: Record<string, unknown>,
  raw: unknown,
): Promise<McpActionResult> {
  const text = flattenMcpToolResult(raw, {
    preferStructuredContent: tool.annotations?.readOnlyHint === true,
  });
  const mcpApp = await extractMcpAppPayload(manager, tool, input, raw);
  return {
    [MCP_ACTION_RESULT_MARKER]: true,
    text,
    raw,
    serverId: tool.source,
    toolName: tool.name,
    originalToolName: tool.originalName,
    input,
    ...(mcpApp ? { mcpApp } : {}),
  };
}

function buildMcpErrorActionResult(
  tool: McpTool,
  input: Record<string, unknown>,
  text: string,
): McpActionResult {
  return {
    [MCP_ACTION_RESULT_MARKER]: true,
    text,
    raw: {
      isError: true,
      content: [{ type: "text", text }],
    },
    serverId: tool.source,
    toolName: tool.name,
    originalToolName: tool.originalName,
    input,
  };
}

async function extractMcpAppPayload(
  manager: McpClientManager,
  tool: McpTool,
  input: Record<string, unknown>,
  raw: unknown,
): Promise<AgentMcpAppPayload | undefined> {
  const inlineResource = findInlineMcpAppResource(raw);
  const resourceUri =
    inlineResource?.uri ??
    resourceUriFromTool(tool) ??
    resourceUriFromResult(raw);
  if (!resourceUri) return undefined;

  const resource =
    inlineResource ?? (await readMcpAppResource(manager, tool, resourceUri));

  return {
    serverId: tool.source,
    toolName: tool.name,
    originalToolName: tool.originalName,
    resourceUri,
    toolInput: input,
    toolResult:
      raw && typeof raw === "object"
        ? ({ ...(raw as Record<string, unknown>) } as Record<string, unknown>)
        : {
            content: [
              {
                type: "text",
                text: String(raw ?? ""),
              },
            ],
          },
    tool: toolForMcpAppPayload(tool),
    ...(resource ? { resource } : {}),
  };
}

function resourceUriFromTool(tool: McpTool): string | undefined {
  try {
    return getToolUiResourceUri(tool.raw as any);
  } catch {
    return undefined;
  }
}

function resourceUriFromResult(raw: unknown): string | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const meta = (raw as any)._meta;
  const nested = meta?.ui?.resourceUri;
  if (typeof nested === "string" && nested.startsWith("ui://")) return nested;
  const flat = meta?.["ui/resourceUri"] ?? meta?.["ui.resourceUri"];
  if (typeof flat === "string" && flat.startsWith("ui://")) return flat;
  return findInlineMcpAppResource(raw)?.uri;
}

function findInlineMcpAppResource(
  raw: unknown,
): AgentMcpAppResourceContent | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const content = Array.isArray((raw as any).content)
    ? ((raw as any).content as unknown[])
    : [];
  for (const part of content) {
    const resource = normalizeMcpAppResourceContent(part);
    if (resource) return resource;
  }
  return undefined;
}

function normalizeMcpAppResourceContent(
  part: unknown,
): AgentMcpAppResourceContent | undefined {
  if (!part || typeof part !== "object") return undefined;
  const candidate =
    (part as any).type === "resource"
      ? (part as any).resource
      : ((part as any).resource ?? part);
  if (!candidate || typeof candidate !== "object") return undefined;
  const uri = (candidate as any).uri;
  if (typeof uri !== "string" || !uri.startsWith("ui://")) return undefined;
  const mimeType =
    typeof (candidate as any).mimeType === "string"
      ? (candidate as any).mimeType
      : undefined;
  if (mimeType && !mimeType.includes(MCP_APP_MIME_TYPE)) return undefined;
  const text =
    typeof (candidate as any).text === "string"
      ? (candidate as any).text
      : undefined;
  const blob =
    typeof (candidate as any).blob === "string"
      ? (candidate as any).blob
      : undefined;
  const meta =
    (candidate as any)._meta && typeof (candidate as any)._meta === "object"
      ? ((candidate as any)._meta as Record<string, unknown>)
      : (part as any)._meta && typeof (part as any)._meta === "object"
        ? ((part as any)._meta as Record<string, unknown>)
        : undefined;
  return {
    uri,
    ...(mimeType ? { mimeType } : {}),
    ...(text ? { text } : {}),
    ...(blob ? { blob } : {}),
    ...(meta ? { _meta: meta } : {}),
  };
}

async function readMcpAppResource(
  manager: McpClientManager,
  tool: McpTool,
  resourceUri: string,
): Promise<AgentMcpAppResourceContent | undefined> {
  try {
    const result = await manager.readResourceForTool(tool.name, resourceUri);
    const contents = Array.isArray((result as any)?.contents)
      ? ((result as any).contents as unknown[])
      : [];
    for (const content of contents) {
      const resource = normalizeMcpAppResourceContent(content);
      if (
        resource?.uri === resourceUri ||
        (resource && contents.length === 1)
      ) {
        return resource;
      }
    }
  } catch (err: any) {
    console.warn(
      `[mcp-client] Failed to read MCP App resource ${resourceUri}: ${err?.message ?? err}`,
    );
  }
  return undefined;
}

export {
  registerWorkspaceConnectionMcpProvider,
  type WorkspaceConnectionMcpProvider,
} from "./workspace-connection-servers.js";
