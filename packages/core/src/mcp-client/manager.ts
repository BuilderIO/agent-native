import {
  MCP_APP_EXTENSION_ID,
  MCP_APP_MIME_TYPE,
  noteExternalWrite,
  type ActionAuthorize,
  type ActionRunContext,
} from "../action.js";
import { ssrfSafeFetch } from "../extensions/url-safety.js";
import { isJsonSchemaObject } from "../json-schema/subschemas.js";
import {
  plainJsonSnapshot,
  UnusableSchemaError,
} from "../json-schema/unusable-schema.js";
import { assertUsableSchema } from "../json-schema/usable-schema.js";
import type { McpConfig, McpServerConfig } from "./config.js";
import {
  formatMcpConnectError,
  httpStatusFromError,
  isMcpTransportDisconnectError,
  McpToolCallReplayRefusedError,
  type McpToolCallDisconnectReason,
} from "./errors.js";
import {
  isFirstPartyRemoteEndpointTrusted,
  parseMergedKey,
} from "./remote-store.js";
import {
  isDesktopChildComputerMcpOrigin,
  isLocalMcpRuntime,
} from "./remote-url.js";
import {
  capabilitiesAdvertiseSkills,
  extractVerifiedSkillResource,
  MCP_SKILLS_EXTENSION_ID,
  McpSkillError,
  mcpSkillGetResultSchema,
  mcpSkillListResultSchema,
  normalizeSha256Digest,
  parseSkillGetResult,
  parseSkillListResult,
  parseSkillUri,
  type McpSkillGetResult,
  type McpSkillListOptions,
  type McpSkillListResult,
  type McpSkillReadOptions,
  type McpSkillResourceContent,
} from "./skills.js";
import {
  isWorkspaceConnectionMcpServer,
  resolveWorkspaceConnectionMcpBearer,
  type McpWorkspaceConnectionAuth,
} from "./workspace-connection-servers.js";

export const MCP_TOOL_PREFIX = "mcp__";

function replayableMcpBody(
  body: BodyInit | null | undefined,
): BodyInit | undefined {
  if (
    typeof body === "string" ||
    body instanceof URLSearchParams ||
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  ) {
    return body;
  }
  return undefined;
}

function preparedMcpBody(
  request: Request,
  init?: RequestInit,
): BodyInit | undefined {
  return replayableMcpBody(init?.body) ?? request.body ?? undefined;
}

export async function fetchMcpOriginBound(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  origin: string,
): Promise<Response> {
  const request = new Request(input, init);
  return fetchPreparedMcpRequest(
    request,
    origin,
    preparedMcpBody(request, init),
  );
}

function fetchPreparedMcpRequest(
  request: Request,
  origin: string,
  body: BodyInit | undefined,
): Promise<Response> {
  if (new URL(request.url).origin !== origin) {
    throw new Error("MCP destination changed origin");
  }
  const requestOptions: RequestInit & { duplex?: "half" } = {
    method: request.method,
    headers: request.headers,
    ...(body !== undefined ? { body } : {}),
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
    signal: request.signal,
    cache: request.cache,
    credentials: request.credentials,
    integrity: request.integrity,
    keepalive: request.keepalive,
    mode: request.mode,
    referrer: request.referrer,
    referrerPolicy: request.referrerPolicy,
  };
  const parsedOrigin = new URL(origin);
  const localRuntime = isLocalMcpRuntime();
  return ssrfSafeFetch(request.url, requestOptions, {
    ...(localRuntime && parsedOrigin.hostname === "localhost"
      ? { allowedLocalhostOrigin: origin }
      : (localRuntime && parsedOrigin.hostname === "127.0.0.1") ||
          isDesktopChildComputerMcpOrigin(origin)
        ? { allowedPrivateOrigins: [origin] }
        : {}),
    assertUrlAllowed: (candidate) => {
      if (new URL(candidate).origin !== origin) {
        throw new Error("MCP destination changed origin");
      }
    },
  });
}

export interface McpTool {
  source: string;
  name: string;
  originalName: string;
  description: string;
  inputSchema: Record<string, unknown>;
  title?: string;
  outputSchema?: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
  raw: Record<string, unknown>;
}

interface ServerEntry {
  id: string;
  config: McpServerConfig;
  client: any;
  transport: any;
  tools: McpTool[];
  error?: string;
  connectErrorStatus?: number;
  /** When a failed connection may next be retried in the background. */
  retryAfter?: number;
  /** Why each listed tool left out of `tools` cannot be offered. */
  unusableTools?: string[];
  pendingRequests: number;
  pendingRequestsDrained: Promise<void>;
  resolvePendingRequests?: () => void;
  replacement?: ServerEntry;
}

type ErrorSink = (error: unknown) => void;

/**
 * Why a listed tool cannot be offered to the model, or null when it can. A
 * schema `assertUsableSchema` refuses would fail every turn it is sent in or
 * be widened to accept what it refuses, so the tool is held back and the
 * reason reported with the server's status instead.
 */
function unusableToolReason(tool: {
  name: string;
  inputSchema?: unknown;
}): string | null {
  if (!isJsonSchemaObject(tool.inputSchema)) return null;
  try {
    assertUsableSchema(plainJsonSnapshot(tool.inputSchema));
    return null;
  } catch (error) {
    if (!(error instanceof UnusableSchemaError)) throw error;
    return `Tool "${tool.name}" is unavailable: its input schema ${error.reason} at ${error.path || "/"}.`;
  }
}

type ListedTool = {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
};

/**
 * The tools a `tools/list` result offers, and why each one it leaves out
 * cannot be offered. A tool listed exactly as in `previous` keeps its object,
 * because `callTool` refuses a call whose tool changed while it was being
 * authorized.
 */
function readListedTools(
  serverId: string,
  listed: { tools?: ListedTool[] } | undefined,
  previous: McpTool[] = [],
): { tools: McpTool[]; unusableTools: string[] } {
  const tools: McpTool[] = [];
  const unusableTools: string[] = [];
  for (const t of listed?.tools ?? []) {
    const reason = unusableToolReason(t);
    if (reason) {
      unusableTools.push(reason);
      continue;
    }
    const name = buildPrefixedName(serverId, t.name);
    const same = previous.find(
      (tool) =>
        tool.name === name && JSON.stringify(tool.raw) === JSON.stringify(t),
    );
    tools.push(
      same ?? {
        source: serverId,
        name,
        originalName: t.name,
        ...(t.title ? { title: t.title } : {}),
        description: t.description ?? t.name,
        inputSchema: (t.inputSchema ?? {
          type: "object",
          properties: {},
        }) as Record<string, unknown>,
        ...(t.outputSchema ? { outputSchema: t.outputSchema } : {}),
        ...(t.annotations ? { annotations: t.annotations } : {}),
        ...(t._meta ? { _meta: t._meta } : {}),
        raw: { ...t },
      },
    );
  }
  return { tools, unusableTools };
}

function isNode(): boolean {
  return (
    typeof process !== "undefined" &&
    !!(process as any).versions?.node &&
    typeof (process as any).versions.node === "string"
  );
}

function buildPrefixedName(serverId: string, toolName: string): string {
  return `${MCP_TOOL_PREFIX}${serverId}__${toolName}`;
}

export function buildMcpToolName(serverId: string, toolName: string): string {
  return buildPrefixedName(serverId, toolName);
}

export function parseMcpToolName(
  prefixedName: string,
): { serverId: string; toolName: string } | null {
  if (!prefixedName.startsWith(MCP_TOOL_PREFIX)) return null;
  const rest = prefixedName.slice(MCP_TOOL_PREFIX.length);
  const idx = rest.indexOf("__");
  if (idx < 0) return null;
  return {
    serverId: rest.slice(0, idx),
    toolName: rest.slice(idx + 2),
  };
}

export interface McpClientManagerOptions {
  debug?: boolean;
  connectTimeoutMs?: number;
  /** Abandons in-flight server connects and closes their transports when it aborts. */
  signal?: AbortSignal;
  /** Advertise the MCP Skills extension (`io.modelcontextprotocol/skills`) during client handshake. */
  enableSkills?: boolean;
}

export interface McpToolCallOptions {
  /** Identity and invocation source forwarded to the authorization callback. */
  context?: ActionRunContext;
  /** Fallback used by standalone action wrappers without a manager resolver. */
  authorize?: ActionAuthorize<Record<string, unknown>>;
  /**
   * Explicitly allow reconnecting and replaying this tool call if the session
   * expires or the transport disconnects after dispatch. Defaults to automatic
   * replay only when the tool declares `annotations.readOnlyHint === true`.
   */
  retryOnDisconnect?: boolean;
  /**
   * Explicit replay override. Setting `false` always disables automatic replay
   * after dispatch, even for tools declaring `readOnlyHint: true`.
   */
  allowReplay?: boolean;
  /**
   * Explicit idempotency flag. Setting `false` always disables automatic replay
   * after dispatch, even if `retryOnDisconnect` or `readOnlyHint` is set.
   */
  idempotent?: boolean;
}

/**
 * Returns true when a dispatched MCP tool call may be automatically replayed
 * after an expired session or transport disconnect.
 */
export function isToolCallReplayable(
  tool: Pick<McpTool, "annotations">,
  options: Pick<
    McpToolCallOptions,
    "retryOnDisconnect" | "allowReplay" | "idempotent"
  > = {},
): boolean {
  if (
    options.idempotent === false ||
    options.allowReplay === false ||
    options.retryOnDisconnect === false
  ) {
    return false;
  }
  if (options.retryOnDisconnect === true || options.allowReplay === true) {
    return true;
  }
  return tool.annotations?.readOnlyHint === true;
}

function classifyCallDisconnect(
  error: unknown,
  sessionId: unknown,
): McpToolCallDisconnectReason | null {
  if (
    typeof sessionId === "string" &&
    sessionId.length > 0 &&
    httpStatusFromError(error) === 404
  ) {
    return "session_expired";
  }
  if (isMcpTransportDisconnectError(error)) {
    return "transport_disconnect";
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readServerCapabilitiesFromClient(
  client: unknown,
): Record<string, unknown> | undefined {
  if (!isRecord(client)) return undefined;
  const getCapabilities = client.getServerCapabilities;
  if (typeof getCapabilities === "function") {
    const capabilities: unknown = getCapabilities.call(client);
    if (isRecord(capabilities)) return capabilities;
  }
  const getDiscoverResult = client.getDiscoverResult;
  if (typeof getDiscoverResult === "function") {
    const discoverResult: unknown = getDiscoverResult.call(client);
    if (isRecord(discoverResult) && isRecord(discoverResult.capabilities)) {
      return discoverResult.capabilities;
    }
  }
  return undefined;
}

function clientAdvertisesSkillsCapability(client: unknown): boolean {
  if (!isRecord(client)) return false;
  const getCapabilities = client.getServerCapabilities;
  if (typeof getCapabilities === "function") {
    const capabilities: unknown = getCapabilities.call(client);
    if (capabilitiesAdvertiseSkills(capabilities)) return true;
  }
  const getDiscoverResult = client.getDiscoverResult;
  if (typeof getDiscoverResult === "function") {
    const discoverResult: unknown = getDiscoverResult.call(client);
    if (
      isRecord(discoverResult) &&
      capabilitiesAdvertiseSkills(discoverResult.capabilities)
    ) {
      return true;
    }
  }
  return false;
}

async function sendClientExtensionRequest(
  client: unknown,
  serverId: string,
  method: string,
  params: Record<string, unknown>,
  resultSchema: unknown,
): Promise<unknown> {
  if (!isRecord(client) || typeof client.request !== "function") {
    throw new McpSkillError(
      "SKILLS_UNSUPPORTED",
      `MCP server "${serverId}" client does not support extension request "${method}"`,
      { serverId },
    );
  }
  return client.request.call(client, { method, params }, resultSchema);
}

export type McpToolAuthorizationResolver = (
  tool: McpTool,
) => ActionAuthorize<Record<string, unknown>> | undefined;

function newServerEntry(id: string, config: McpServerConfig): ServerEntry {
  return {
    id,
    config,
    client: null,
    transport: null,
    tools: [],
    pendingRequests: 0,
    pendingRequestsDrained: Promise.resolve(),
  };
}

function sameServerConfig(a: McpServerConfig, b: McpServerConfig): boolean {
  const typeA = a.type ?? "stdio";
  const typeB = b.type ?? "stdio";
  if (typeA !== typeB) return false;
  if (typeA === "http" && b.type === "http" && a.type === "http") {
    const errorIdentity = (error?: Error): string | undefined => {
      if (!error) return undefined;
      const metadata = error as Error & { code?: unknown; reason?: unknown };
      return JSON.stringify([
        error.name,
        error.message,
        metadata.code,
        metadata.reason,
      ]);
    };
    return (
      a.url === b.url &&
      JSON.stringify(a.headers ?? {}) === JSON.stringify(b.headers ?? {}) &&
      a.secretRequestOrigin === b.secretRequestOrigin &&
      a.oauthAccessRefresh?.identity === b.oauthAccessRefresh?.identity &&
      errorIdentity(a.configurationError) ===
        errorIdentity(b.configurationError) &&
      a.firstParty === b.firstParty &&
      a.firstPartyAppId === b.firstPartyAppId &&
      a.firstPartyOrgId === b.firstPartyOrgId &&
      JSON.stringify(a.workspaceConnection ?? null) ===
        JSON.stringify(b.workspaceConnection ?? null)
    );
  }
  if (a.type !== "http" && b.type !== "http") {
    return (
      a.command === b.command &&
      JSON.stringify(a.args ?? []) === JSON.stringify(b.args ?? []) &&
      JSON.stringify(a.env ?? {}) === JSON.stringify(b.env ?? {}) &&
      (a.cwd ?? "") === (b.cwd ?? "")
    );
  }
  return false;
}

async function safelyClose(value: any, recordError?: ErrorSink): Promise<void> {
  try {
    if (value?.close) await value.close();
  } catch (err) {
    recordError?.(err);
  }
}

function guardClose(
  value: any,
  recordError: ErrorSink,
): (() => void) | undefined {
  if (!value || typeof value.close !== "function") return undefined;
  const originalClose = value.close.bind(value);
  value.close = async (...args: unknown[]) => {
    try {
      return await originalClose(...args);
    } catch (err) {
      recordError(err);
      return undefined;
    }
  };
  return () => {
    value.close = originalClose;
  };
}

type SdkModules = {
  Client: any;
  StdioClientTransport: any;
  StreamableHTTPClientTransport: any;
};

const DEFAULT_MCP_CONNECT_TIMEOUT_MS = 5_000;
// A server that refused our credentials will refuse them again until someone
// reconnects it, and a workspace connection's token is read per request, so a
// reconnect does not change the server's config. Retry it, but rarely.
const FAILED_SERVER_RETRY_MS = 30_000;
const REFUSED_SERVER_RETRY_MS = 5 * 60_000;

export interface McpReconfigureOptions {
  /**
   * `"background"` retries an unchanged server left in an error state without
   * holding the caller: it has no tools to offer, so a chat turn loses nothing
   * by starting without it.
   */
  failedServers?: "await" | "background";
}

function mcpConnectTimeoutMs(configured?: number): number {
  const raw =
    typeof process !== "undefined"
      ? process.env.AGENT_NATIVE_MCP_CLIENT_CONNECT_TIMEOUT_MS ||
        process.env.MCP_CLIENT_CONNECT_TIMEOUT_MS
      : undefined;
  const parsed = raw ? Number(raw) : NaN;
  if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  if (Number.isFinite(configured) && (configured as number) >= 0) {
    return configured as number;
  }
  return DEFAULT_MCP_CONNECT_TIMEOUT_MS;
}

async function withConnectTimeout<T>(
  work: Promise<T>,
  label: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  const timed = Number.isFinite(timeoutMs) && timeoutMs > 0;
  if (!timed && !signal) return work;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  const cutoffs: Array<Promise<never>> = [];
  if (timed) {
    cutoffs.push(
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    );
  }
  if (signal) {
    cutoffs.push(
      new Promise<never>((_resolve, reject) => {
        if (signal.aborted) {
          reject(signal.reason);
          return;
        }
        onAbort = () => reject(signal.reason);
        signal.addEventListener("abort", onAbort, { once: true });
      }),
    );
  }
  try {
    return await Promise.race([work, ...cutoffs]);
  } finally {
    if (timer) clearTimeout(timer);
    if (onAbort) signal?.removeEventListener("abort", onAbort);
  }
}

const TOOL_CALL_NOT_SENT = Symbol("agent-native.mcp.toolCallNotSent");

function markNotSent<E extends Error>(error: E): E {
  return Object.assign(error, { [TOOL_CALL_NOT_SENT]: true });
}

/** True when `callTool` refused before sending, so the tool did not run. */
export function mcpToolCallWasNotSent(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error as Error & { [TOOL_CALL_NOT_SENT]?: true })[TOOL_CALL_NOT_SENT] ===
      true
  );
}

export class McpClientManager {
  private readonly servers: Map<string, ServerEntry> = new Map();
  private readonly debug: boolean;
  private readonly connectTimeoutMs: number | undefined;
  private readonly signal: AbortSignal | undefined;
  private readonly enableSkills: boolean;
  private started = false;
  private config: McpConfig | null;
  private sdk: SdkModules | null = null;
  private readonly listeners: Set<() => void> = new Set();
  private resolveToolAuthorization?: McpToolAuthorizationResolver;
  private reconfigureQueue: Promise<unknown> = Promise.resolve();
  private readonly toolRefreshes = new Map<string, Promise<void>>();
  private readonly failedServerRetries = new Map<
    ServerEntry,
    AbortController
  >();

  constructor(config: McpConfig | null, options: McpClientManagerOptions = {}) {
    this.config = config;
    this.debug = !!options.debug;
    this.connectTimeoutMs = options.connectTimeoutMs;
    this.signal = options.signal;
    this.enableSkills = options.enableSkills === true;
  }

  /**
   * Install the app-owned authorization resolver used by every MCP tool-call
   * surface. Passing `undefined` restores the backwards-compatible no-policy
   * behavior.
   */
  setToolAuthorizationResolver(resolver?: McpToolAuthorizationResolver): void {
    this.resolveToolAuthorization = resolver;
  }

  get enabled(): boolean {
    return !!this.config && Object.keys(this.config.servers).length > 0;
  }

  getConfig(): McpConfig | null {
    return this.config;
  }

  get configuredServers(): string[] {
    if (!this.config) return [];
    return Object.keys(this.config.servers);
  }

  get connectedServers(): string[] {
    return Array.from(this.servers.values())
      .filter((s) => s.client && !s.error)
      .map((s) => s.id);
  }

  private async loadSdk(needStdio: boolean): Promise<SdkModules | null> {
    if (this.sdk) {
      if (needStdio && !this.sdk.StdioClientTransport && isNode()) {
        try {
          const stdioMod = await import("@modelcontextprotocol/client/stdio");
          this.sdk.StdioClientTransport = stdioMod.StdioClientTransport;
        } catch (err: any) {
          console.warn(
            `[mcp-client] Failed to load stdio transport: ${err?.message ?? err}.`,
          );
        }
      }
      return this.sdk;
    }
    try {
      const clientMod = await import("@modelcontextprotocol/client");
      let StdioClientTransport: any = null;
      if (needStdio && isNode()) {
        try {
          const stdioMod = await import("@modelcontextprotocol/client/stdio");
          StdioClientTransport = stdioMod.StdioClientTransport;
        } catch (err: any) {
          console.warn(
            `[mcp-client] Failed to load stdio transport: ${err?.message ?? err}.`,
          );
        }
      }
      this.sdk = {
        Client: clientMod.Client,
        StdioClientTransport,
        StreamableHTTPClientTransport: clientMod.StreamableHTTPClientTransport,
      };
      return this.sdk;
    } catch (err: any) {
      console.warn(
        `[mcp-client] Failed to load MCP SDK: ${err?.message ?? err}. MCP tools disabled.`,
      );
      return null;
    }
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange(): void {
    for (const l of this.listeners) {
      try {
        l();
      } catch (err: any) {
        console.warn(
          `[mcp-client] onChange listener threw: ${err?.message ?? err}`,
        );
      }
    }
  }

  /**
   * Connect to each configured MCP server (stdio or http) and enumerate tools.
   * Individual server failures are logged and skipped — the manager stays
   * usable with whichever servers did come up.
   *
   * Queued against `reconfigure()` so a `reconfigure` that lands before
   * `start()` finishes can't race on `this.started` / `this.servers`.
   */
  async start(): Promise<void> {
    const task = this.reconfigureQueue.then(() => this.startInternal());
    this.reconfigureQueue = task.catch(() => {
      /* failures surface on the caller, not on the queue */
    });
    return task;
  }

  private async startInternal(): Promise<void> {
    if (this.started) return;
    this.started = true;
    if (!this.enabled) return;

    const needStdio = Object.values(this.config!.servers).some(
      (cfg) => (cfg.type ?? "stdio") === "stdio",
    );
    const sdk = await this.loadSdk(needStdio);
    if (!sdk) return;

    const entries = Object.entries(this.config!.servers);
    await Promise.all(
      entries.map(async ([id, cfg]) => this.addServer(id, cfg, sdk)),
    );
    this.emitChange();
  }

  private async addServer(
    id: string,
    cfg: McpServerConfig,
    sdk: SdkModules,
  ): Promise<void> {
    if (this.servers.has(id)) {
      console.warn(
        `[mcp-client] Duplicate server ID '${id}' — overwriting previous registration`,
      );
    }
    const entry = newServerEntry(id, cfg);
    this.servers.set(id, entry);
    await this.connectEntry(entry, sdk);
  }

  private async connectEntry(
    entry: ServerEntry,
    sdk: SdkModules,
    signal = this.signal,
  ): Promise<void> {
    try {
      await this.connectServer(entry, sdk, signal);
      console.log(
        `[mcp-client] connected to ${entry.id}: ${entry.tools.length} tools`,
      );
    } catch (err: any) {
      entry.error = formatMcpConnectError(err);
      const status = httpStatusFromError(err);
      if (status !== undefined) entry.connectErrorStatus = status;
      entry.retryAfter =
        Date.now() +
        (status === 401 || status === 403
          ? REFUSED_SERVER_RETRY_MS
          : FAILED_SERVER_RETRY_MS);
      console.warn(
        `[mcp-client] failed to connect to ${entry.id}: ${entry.error}`,
      );
    }
  }

  private retryFailedServerInBackground(failed: ServerEntry): void {
    if (this.failedServerRetries.has(failed)) return;
    if ((failed.retryAfter ?? 0) > Date.now()) return;
    // Closing the failed entry aborts this, so a connect with no timeout
    // cannot outlive a stop or a reconfigure that dropped the server.
    const retry = new AbortController();
    this.failedServerRetries.set(failed, retry);
    void this.reconnectFailedServer(failed, retry.signal)
      .catch((error) => {
        console.warn(
          `[mcp-client] background retry of ${failed.id} failed:`,
          error,
        );
      })
      .finally(() => {
        this.failedServerRetries.delete(failed);
      });
  }

  private async reconnectFailedServer(
    failed: ServerEntry,
    cancelled: AbortSignal,
  ): Promise<void> {
    const sdk = await this.loadSdk((failed.config.type ?? "stdio") === "stdio");
    if (!sdk || cancelled.aborted) return;
    const fresh = newServerEntry(failed.id, failed.config);
    const signal = this.signal
      ? AbortSignal.any([this.signal, cancelled])
      : cancelled;
    await this.connectEntry(fresh, sdk, signal);
    // A reconfigure or stop that ran meanwhile already decided this server.
    if (this.servers.get(failed.id) !== failed) {
      await this.closeEntry(fresh);
      return;
    }
    this.servers.set(failed.id, fresh);
    this.emitChange();
    // A runtime error leaves the failed entry's client open, possibly with
    // tool calls still running on it.
    await failed.pendingRequestsDrained;
    await this.closeEntry(failed);
  }

  private async connectServer(
    entry: ServerEntry,
    sdk: SdkModules,
    signal: AbortSignal | undefined,
  ): Promise<void> {
    const cfg = entry.config;
    const { Client } = sdk;

    let transport: any;
    if (cfg.type === "http") {
      if (cfg.configurationError) throw cfg.configurationError;
      if (!sdk.StreamableHTTPClientTransport) {
        throw new Error("HTTP transport not available");
      }
      const requestInit: Record<string, unknown> = {};
      const staticHeaders = { ...(cfg.headers ?? {}) };
      const transportOptions: Record<string, unknown> = { requestInit };
      if (isWorkspaceConnectionMcpServer(cfg)) {
        removeAuthorizationHeaders(staticHeaders);
        if (Object.keys(staticHeaders).length > 0) {
          requestInit.headers = staticHeaders;
        }
        const auth = cfg.workspaceConnection;
        transportOptions.fetch = async (input: unknown, init?: unknown) =>
          fetchMcpOriginBound(
            input as Parameters<typeof fetch>[0],
            await buildWorkspaceConnectionRequestInit(
              staticHeaders,
              init,
              auth,
            ),
            new URL(cfg.url).origin,
          );
      } else if (this.shouldInjectFirstPartyIdentity(entry)) {
        const baselineHeaders = { ...staticHeaders };
        removeAuthorizationHeaders(baselineHeaders);
        if (Object.keys(baselineHeaders).length > 0) {
          requestInit.headers = baselineHeaders;
        }
        transportOptions.fetch = async (input: unknown, init?: unknown) => {
          const trust = this.firstPartyTrust(entry);
          return fetchMcpOriginBound(
            input as Parameters<typeof fetch>[0],
            await buildFirstPartyRequestInit(staticHeaders, init, trust),
            new URL(cfg.url).origin,
          );
        };
      } else {
        if (Object.keys(staticHeaders).length > 0) {
          requestInit.headers = staticHeaders;
        }
        transportOptions.fetch = async (
          input: RequestInfo | URL,
          init?: RequestInit,
        ) => {
          return fetchMcpOriginBound(
            input,
            init,
            cfg.secretRequestOrigin ?? new URL(cfg.url).origin,
          );
        };
      }
      if (
        !this.shouldInjectFirstPartyIdentity(entry) &&
        cfg.oauthAccessRefresh &&
        typeof fetch === "function"
      ) {
        const refreshAccessToken = cfg.oauthAccessRefresh.refresh;
        let refreshedAuthorization: string | undefined;
        transportOptions.fetch = async (
          input: RequestInfo | URL,
          init?: RequestInit,
        ) => {
          const request = new Request(input, init);
          if (refreshedAuthorization) {
            request.headers.set("Authorization", refreshedAuthorization);
          }
          const origin = new URL(cfg.url).origin;
          const retryRequest =
            input instanceof Request && init?.body === undefined && request.body
              ? request.clone()
              : undefined;
          const body = preparedMcpBody(request, init);
          let response: Response;
          try {
            response = await fetchPreparedMcpRequest(request, origin, body);
          } catch (error) {
            void retryRequest?.body?.cancel().catch(() => {});
            throw error;
          }
          if (response.status !== 401) {
            void retryRequest?.body?.cancel().catch(() => {});
            return response;
          }
          if (body instanceof ReadableStream && !retryRequest) return response;

          let accessToken: string | null;
          try {
            accessToken = await refreshAccessToken();
          } catch {
            void retryRequest?.body?.cancel().catch(() => {});
            if (this.debug) {
              console.warn(
                `[mcp-client] OAuth refresh failed for ${entry.id}; preserving 401`,
              );
            }
            return response;
          }
          if (
            !accessToken ||
            request.headers.get("authorization") === `Bearer ${accessToken}`
          ) {
            void retryRequest?.body?.cancel().catch(() => {});
            return response;
          }

          await response.body?.cancel();
          refreshedAuthorization = `Bearer ${accessToken}`;
          request.headers.set("Authorization", refreshedAuthorization);
          const retryBody = retryRequest?.body ?? body;
          return fetchPreparedMcpRequest(
            request,
            origin,
            retryBody ?? undefined,
          );
        };
      }
      transport = new sdk.StreamableHTTPClientTransport(
        new URL(cfg.url),
        transportOptions,
      );
    } else {
      if (!sdk.StdioClientTransport) {
        throw new Error(
          "Stdio transport not available (needs Node runtime with MCP SDK)",
        );
      }
      const { command, args = [], env, cwd } = cfg;
      // SECURITY: stdio MCP servers run as child processes that inherit
      // their environment from us. We previously merged the entire
      // `process.env` into the child, which exposed every deployment
      // secret (A2A_SECRET, ANTHROPIC_API_KEY, BUILDER_PRIVATE_KEY, all
      // database URLs, all platform tokens) to any MCP server in
      // `mcp.config.json` — a malicious npx-fetched server could exfil
      // them by reading its own env. Instead, only forward a minimal
      // baseline plus the keys explicitly listed in `cfg.env`. See
      // finding #10 in /tmp/security-audit/12-mcp-a2a-agent.md.
      const ENV_ALLOWLIST = [
        "PATH",
        "HOME",
        "TMPDIR",
        "LANG",
        "LC_ALL",
        "USER",
        "SHELL",
      ];
      const baseline: Record<string, string> = {};
      for (const k of ENV_ALLOWLIST) {
        const v = process.env[k];
        if (typeof v === "string") baseline[k] = v;
      }
      const mergedEnv = env ? { ...baseline, ...env } : baseline;
      transport = new sdk.StdioClientTransport({
        command,
        args,
        env: mergedEnv as Record<string, string>,
        cwd,
      });
    }

    const client = new Client(
      { name: "agent-native-mcp-client", version: "1.0.0" },
      {
        capabilities: {
          extensions: {
            [MCP_APP_EXTENSION_ID]: {
              mimeTypes: [MCP_APP_MIME_TYPE],
            },
            ...(this.enableSkills ? { [MCP_SKILLS_EXTENSION_ID]: {} } : {}),
          },
        },
        versionNegotiation: { mode: "auto" },
      } as any,
    );
    let handshakeComplete = false;
    let callbackError: unknown;
    let callbackErrorsAreHttp400 = true;
    const recordConnectionError: ErrorSink = (error) => {
      const message = formatMcpConnectError(error);
      entry.error = message;
      callbackError ??= error;
      callbackErrorsAreHttp400 &&= httpStatusFromError(error) === 400;
      if (handshakeComplete) this.emitChange();
      if (this.debug) {
        console.warn(
          `[mcp-client] ${handshakeComplete ? "runtime" : "handshake"} error from ${entry.id}: ${message}`,
        );
      }
    };
    const restoreClientClose = guardClose(client, recordConnectionError);
    const restoreTransportClose = guardClose(transport, recordConnectionError);
    client.onerror = recordConnectionError;
    transport.onerror = recordConnectionError;

    try {
      const timeoutMs = mcpConnectTimeoutMs(this.connectTimeoutMs);
      await withConnectTimeout(
        Promise.resolve(client.connect(transport)),
        `MCP server ${entry.id} connect`,
        timeoutMs,
        signal,
      );
      if (callbackError) {
        // Auto-negotiation can report its rejected probe before fallback succeeds.
        const negotiatedAfterProbe =
          cfg.type === "http" &&
          httpStatusFromError(callbackError) === 400 &&
          callbackErrorsAreHttp400 &&
          typeof client.getNegotiatedProtocolVersion === "function" &&
          Boolean(client.getNegotiatedProtocolVersion());
        if (!negotiatedAfterProbe) throw callbackError;
        callbackError = undefined;
        entry.error = undefined;
      }
      const listed = await withConnectTimeout(
        Promise.resolve(client.listTools()),
        `MCP server ${entry.id} tools/list`,
        timeoutMs,
        signal,
      );
      if (callbackError) throw callbackError;
      const { tools, unusableTools } = readListedTools(entry.id, listed);

      entry.client = client;
      entry.transport = transport;
      entry.unusableTools = unusableTools;
      entry.tools = tools;
      handshakeComplete = true;
    } catch (err) {
      await safelyClose(client, recordConnectionError);
      await safelyClose(transport, recordConnectionError);
      throw err;
    } finally {
      restoreClientClose?.();
      restoreTransportClose?.();
    }
  }

  private async closeEntry(entry: ServerEntry): Promise<void> {
    this.failedServerRetries.get(entry)?.abort();
    if (entry.client) entry.client.onerror = undefined;
    if (entry.transport) entry.transport.onerror = undefined;
    await safelyClose(entry.client);
    await safelyClose(entry.transport);
  }

  private beginRequest(entry: ServerEntry): void {
    if (entry.pendingRequests === 0) {
      entry.pendingRequestsDrained = new Promise<void>((resolve) => {
        entry.resolvePendingRequests = resolve;
      });
    }
    entry.pendingRequests += 1;
  }

  private endRequest(entry: ServerEntry): void {
    entry.pendingRequests -= 1;
    if (entry.pendingRequests === 0) {
      entry.resolvePendingRequests?.();
      entry.resolvePendingRequests = undefined;
    }
  }

  private async runRequest<T>(
    entry: ServerEntry,
    operation: (entry: ServerEntry) => Promise<T>,
  ): Promise<T> {
    this.beginRequest(entry);
    try {
      return await operation(entry);
    } finally {
      this.endRequest(entry);
    }
  }

  private async reconnectExpiredSession(
    entry: ServerEntry,
    failedTransport: any,
  ): Promise<ServerEntry | null> {
    const task = this.reconfigureQueue.then(async () => {
      if (
        this.servers.get(entry.id) !== entry ||
        entry.transport !== failedTransport
      ) {
        return this.servers.get(entry.id) === entry.replacement
          ? (entry.replacement ?? null)
          : null;
      }

      await entry.pendingRequestsDrained;
      if (
        this.servers.get(entry.id) !== entry ||
        entry.transport !== failedTransport
      ) {
        return this.servers.get(entry.id) === entry.replacement
          ? (entry.replacement ?? null)
          : null;
      }
      this.servers.delete(entry.id);
      await this.closeEntry(entry);
      const sdk = await this.loadSdk(
        (entry.config.type ?? "stdio") === "stdio",
      );
      if (!sdk) throw new Error("MCP SDK is unavailable");
      await this.addServer(entry.id, entry.config, sdk);
      entry.replacement = this.servers.get(entry.id);
      this.emitChange();
      return entry.replacement ?? null;
    });
    this.reconfigureQueue = task.catch(() => {
      /* failures surface on the caller, not on the queue */
    });
    await task;
    return task;
  }

  private async withExpiredSessionRetry<T>(
    entry: ServerEntry,
    operation: (entry: ServerEntry) => Promise<T>,
  ): Promise<T> {
    const failedTransport = entry.transport;
    const sessionId = failedTransport?.sessionId;
    try {
      return await this.runRequest(entry, operation);
    } catch (error) {
      if (
        typeof sessionId !== "string" ||
        sessionId.length === 0 ||
        httpStatusFromError(error) !== 404
      ) {
        throw error;
      }
      const replacement = await this.reconnectExpiredSession(
        entry,
        failedTransport,
      );
      if (!replacement) throw error;
      if (!replacement.client) {
        throw new Error(
          `MCP server "${entry.id}" is not connected${
            replacement.error ? `: ${replacement.error}` : ""
          }`,
        );
      }
      return this.runRequest(replacement, operation);
    }
  }

  async reconfigure(
    newConfig: McpConfig | null,
    options: McpReconfigureOptions = {},
  ): Promise<{
    added: string[];
    removed: string[];
    unchanged: string[];
    reconnected: string[];
  }> {
    const task = this.reconfigureQueue.then(() =>
      this.reconfigureInternal(newConfig, options),
    );
    this.reconfigureQueue = task.catch(() => {
      /* failures surface on the caller, not on the queue */
    });
    return task;
  }

  private async reconfigureInternal(
    newConfig: McpConfig | null,
    options: McpReconfigureOptions,
  ): Promise<{
    added: string[];
    removed: string[];
    unchanged: string[];
    reconnected: string[];
  }> {
    const prev = this.config;
    this.config = newConfig;

    const prevServers = prev?.servers ?? {};
    const nextServers = newConfig?.servers ?? {};

    const added: string[] = [];
    const removed: string[] = [];
    const unchanged: string[] = [];
    const reconnected: string[] = [];
    const retryLater: ServerEntry[] = [];

    for (const id of Object.keys(prevServers)) {
      if (!(id in nextServers)) {
        removed.push(id);
      } else if (!sameServerConfig(prevServers[id], nextServers[id])) {
        reconnected.push(id);
      } else {
        const entry = this.servers.get(id);
        if (entry?.error && options.failedServers === "background") {
          unchanged.push(id);
          retryLater.push(entry);
        } else if (entry?.error) {
          reconnected.push(id);
        } else {
          unchanged.push(id);
        }
      }
    }
    for (const id of Object.keys(nextServers)) {
      if (!(id in prevServers)) added.push(id);
    }

    const toDisconnect = [...removed, ...reconnected];
    await Promise.all(
      toDisconnect.map(async (id) => {
        const entry = this.servers.get(id);
        if (!entry) return;
        this.servers.delete(id);
        await this.closeEntry(entry);
      }),
    );

    const toConnect = [...added, ...reconnected];
    if (toConnect.length > 0) {
      const needStdio = toConnect.some(
        (id) => (nextServers[id].type ?? "stdio") === "stdio",
      );
      const sdk = await this.loadSdk(needStdio);
      if (sdk) {
        await Promise.all(
          toConnect.map((id) => this.addServer(id, nextServers[id], sdk)),
        );
      }
    }

    if (!this.started && Object.keys(nextServers).length > 0) {
      this.started = true;
    }

    this.emitChange();
    for (const entry of retryLater) this.retryFailedServerInBackground(entry);
    return { added, removed, unchanged, reconnected };
  }

  /**
   * Lists a connected server's tools again over its current connection, so a
   * tool held back for its schema returns once the server fixes it. Unlike a
   * reconnect, this leaves the connection and the calls running on it alone.
   */
  async refreshTools(serverId: string): Promise<void> {
    // One list at a time per server: two in flight could commit in the order
    // they finish and leave the older answer standing.
    const previous = this.toolRefreshes.get(serverId) ?? Promise.resolve();
    const task = previous.then(() => this.listToolsAgain(serverId));
    this.toolRefreshes.set(
      serverId,
      task.catch(() => {
        /* failures surface on the caller, not on the queue */
      }),
    );
    return task;
  }

  private async listToolsAgain(serverId: string): Promise<void> {
    const entry = this.servers.get(serverId);
    if (!entry?.client || entry.error) {
      throw new Error(
        `MCP server "${serverId}" is not connected${
          entry?.error ? `: ${entry.error}` : ""
        }`,
      );
    }
    await this.withExpiredSessionRetry(entry, async (current) => {
      const client = current.client;
      const listed = await withConnectTimeout(
        Promise.resolve(client.listTools()),
        `MCP server ${serverId} tools/list`,
        mcpConnectTimeoutMs(this.connectTimeoutMs),
      );
      // A connection that replaced this one meanwhile listed its own tools.
      if (this.servers.get(serverId) !== current || current.client !== client) {
        return;
      }
      const { tools, unusableTools } = readListedTools(
        serverId,
        listed,
        current.tools,
      );
      current.tools = tools;
      current.unusableTools = unusableTools;
      this.emitChange();
    }).catch(async (error: unknown) => {
      // The SDK records a list that fails at the transport, refused over HTTP
      // or unable to reach the server, as a connection error. Leave the
      // server as a failed connect leaves it: none of its tools offered, and
      // a call to one refused as a call to a server that is not connected
      // instead of sent over the failed connection. A JSON-RPC error or the
      // timeout above records none, so the tools listed before stay.
      const live = this.servers.get(serverId);
      if (live?.client && live.error) {
        const { client, transport } = live;
        Object.assign(live, {
          client: null,
          transport: null,
          tools: [],
          unusableTools: undefined,
        });
        this.emitChange();
        await this.closeEntry({ ...live, client, transport });
      }
      throw error;
    });
  }

  getTools(): McpTool[] {
    if (!this.enabled) return [];
    const out: McpTool[] = [];
    for (const entry of this.servers.values()) {
      for (const tool of entry.tools) out.push(tool);
    }
    return out;
  }

  getTool(prefixedName: string): McpTool | null {
    const parsed = parseMcpToolName(prefixedName);
    if (!parsed) return null;
    const entry = this.servers.get(parsed.serverId);
    return entry?.tools.find((t) => t.name === prefixedName) ?? null;
  }

  getToolsForServer(serverId: string): McpTool[] {
    return [...(this.servers.get(serverId)?.tools ?? [])];
  }

  /** The config the server's current tools were loaded from. */
  getServerConfig(serverId: string): McpServerConfig | null {
    return this.servers.get(serverId)?.config ?? null;
  }

  hasServer(serverId: string): boolean {
    const entry = this.servers.get(serverId);
    return !!entry?.client && !entry.error;
  }

  /** Returns the negotiated server capabilities for a connected server, if available. */
  getServerCapabilities(serverId: string): Record<string, unknown> | undefined {
    const entry = this.servers.get(serverId);
    if (!entry?.client || entry.error) return undefined;
    return readServerCapabilitiesFromClient(entry.client);
  }

  /** Returns true when a connected server advertises the MCP Skills extension (`io.modelcontextprotocol/skills`). */
  serverSupportsSkills(serverId: string): boolean {
    const entry = this.servers.get(serverId);
    if (!entry?.client || entry.error) return false;
    return clientAdvertisesSkillsCapability(entry.client);
  }

  private requireConnectedEntry(serverId: string): ServerEntry {
    const entry = this.servers.get(serverId);
    if (!entry || !entry.client || entry.error) {
      throw new Error(
        `MCP server "${serverId}" is not connected${
          entry?.error ? `: ${entry.error}` : ""
        }`,
      );
    }
    return entry;
  }

  private assertEntrySupportsSkills(entry: ServerEntry): void {
    if (!clientAdvertisesSkillsCapability(entry.client)) {
      throw new McpSkillError(
        "SKILLS_UNSUPPORTED",
        `MCP server "${entry.id}" does not advertise the ${MCP_SKILLS_EXTENSION_ID} capability`,
        { serverId: entry.id },
      );
    }
  }

  /** Lists skills advertised by a connected server supporting `io.modelcontextprotocol/skills`. */
  async listSkills(
    serverId: string,
    options: McpSkillListOptions = {},
  ): Promise<McpSkillListResult> {
    const entry = this.requireConnectedEntry(serverId);
    this.assertEntrySupportsSkills(entry);
    const params: Record<string, unknown> =
      options.cursor !== undefined ? { cursor: options.cursor } : {};
    return this.withExpiredSessionRetry(entry, async (current) => {
      this.assertEntrySupportsSkills(current);
      const raw = await sendClientExtensionRequest(
        current.client,
        serverId,
        "skills/list",
        params,
        mcpSkillListResultSchema,
      );
      return parseSkillListResult(raw, serverId);
    });
  }

  /** Fetches the manifest for a single `skill://` URI from a connected skills-capable server. */
  async getSkill(serverId: string, uri: string): Promise<McpSkillGetResult> {
    parseSkillUri(uri);
    const entry = this.requireConnectedEntry(serverId);
    this.assertEntrySupportsSkills(entry);
    return this.withExpiredSessionRetry(entry, async (current) => {
      this.assertEntrySupportsSkills(current);
      const raw = await sendClientExtensionRequest(
        current.client,
        serverId,
        "skills/get",
        { uri },
        mcpSkillGetResultSchema,
      );
      return parseSkillGetResult(raw, uri, serverId);
    });
  }

  /**
   * Reads a `skill://` resource from a connected skills-capable server and verifies
   * its SHA-256 digest (and declared byte length) against the skill manifest.
   */
  async readSkillResource(
    serverId: string,
    uri: string,
    options: McpSkillReadOptions = {},
  ): Promise<McpSkillResourceContent> {
    const parsedUri = parseSkillUri(uri);
    let expectedDigest: string;
    let expectedSize: number | undefined = options.expectedSize;
    if (options.expectedDigest !== undefined) {
      expectedDigest = normalizeSha256Digest(options.expectedDigest, {
        uri,
        serverId,
      });
    } else {
      const manifestUri = options.skillUri ?? parsedUri.manifestUri;
      if (options.skillUri !== undefined) {
        parseSkillUri(options.skillUri);
      }
      const { skill } = await this.getSkill(serverId, manifestUri);
      const manifestEntry = skill.resources.find(
        (candidate) => candidate.uri === uri,
      );
      if (!manifestEntry) {
        throw new McpSkillError(
          "RESOURCE_NOT_IN_MANIFEST",
          `Skill manifest "${manifestUri}" on MCP server "${serverId}" does not declare resource "${uri}"`,
          { uri, serverId },
        );
      }
      expectedDigest = manifestEntry.digest;
      expectedSize = manifestEntry.size;
    }
    const entry = this.requireConnectedEntry(serverId);
    this.assertEntrySupportsSkills(entry);
    const raw = await this.withExpiredSessionRetry(entry, (current) => {
      this.assertEntrySupportsSkills(current);
      if (typeof current.client.readResource === "function") {
        return current.client.readResource({ uri });
      }
      if (typeof current.client.request === "function") {
        return current.client.request({
          method: "resources/read",
          params: { uri },
        });
      }
      throw new McpSkillError(
        "SKILLS_UNSUPPORTED",
        `MCP server "${serverId}" does not support resources/read`,
        { uri, serverId },
      );
    });
    return extractVerifiedSkillResource(
      raw,
      uri,
      expectedDigest,
      expectedSize,
      serverId,
    );
  }

  private async handleNonReplayableDisconnect(
    entry: ServerEntry,
    failedTransport: unknown,
    serverId: string,
    toolName: string,
    reason: McpToolCallDisconnectReason,
    cause: unknown,
  ): Promise<never> {
    let reconnected = false;
    let reconnectError: string | undefined;
    try {
      const replacement = await this.reconnectExpiredSession(
        entry,
        failedTransport,
      );
      reconnected = Boolean(replacement?.client && !replacement.error);
      if (replacement?.error) {
        reconnectError = replacement.error;
      }
    } catch (err) {
      reconnectError = formatMcpConnectError(err);
    }
    throw new McpToolCallReplayRefusedError({
      serverId,
      toolName,
      reason,
      reconnected,
      ...(reconnectError !== undefined ? { reconnectError } : {}),
      cause,
    });
  }

  /**
   * Rejections this raises before the request reaches the server satisfy
   * `mcpToolCallWasNotSent`; any other rejection may follow a delivered call.
   *
   * After a call crosses the submit boundary, only read-only tools
   * (`annotations.readOnlyHint === true`) or calls explicitly opted in via
   * `retryOnDisconnect: true` / `allowReplay: true` are automatically replayed
   * after session expiry or transport disconnect. Non-replayable calls
   * reconnect cleanly for subsequent calls and throw `McpToolCallReplayRefusedError`.
   */
  async callTool(
    prefixedName: string,
    args: unknown,
    options: McpToolCallOptions = {},
  ): Promise<unknown> {
    const parsed = parseMcpToolName(prefixedName);
    if (!parsed) {
      throw new Error(
        `Tool name "${prefixedName}" does not look like an MCP tool (expected mcp__<server>__<tool>)`,
      );
    }
    const entry = this.servers.get(parsed.serverId);
    if (!entry || !entry.client) {
      throw markNotSent(
        new Error(
          `MCP server "${parsed.serverId}" is not connected${
            entry?.error ? `: ${entry.error}` : ""
          }`,
        ),
      );
    }
    const normalizedArgs =
      args && typeof args === "object" ? (args as Record<string, unknown>) : {};
    const failedTransport: unknown = entry.transport;
    const sessionId: unknown = entry.transport?.sessionId;
    const state: { dispatched: boolean; dispatchedTool?: McpTool } = {
      dispatched: false,
    };

    const runAttempt = async (
      current: ServerEntry,
      replayContext?: { reason: McpToolCallDisconnectReason; cause: unknown },
    ): Promise<unknown> => {
      const known = current.tools.find((t) => t.name === prefixedName);
      if (!known) {
        throw markNotSent(
          new Error(
            `MCP server "${parsed.serverId}" does not expose tool "${parsed.toolName}"`,
          ),
        );
      }
      if (replayContext && !isToolCallReplayable(known, options)) {
        throw new McpToolCallReplayRefusedError({
          serverId: parsed.serverId,
          toolName: parsed.toolName,
          reason: replayContext.reason,
          reconnected: true,
          cause: replayContext.cause,
        });
      }
      const client = current.client;
      const authorize =
        this.resolveToolAuthorization?.(known) ?? options.authorize;
      if (authorize) {
        const verdict = await authorize(normalizedArgs, options.context);
        if (verdict === false) {
          const error = new Error("Not authorized") as Error & {
            statusCode: number;
          };
          error.name = "ForbiddenError";
          error.statusCode = 403;
          throw markNotSent(error);
        }
      }
      const liveEntry = this.servers.get(parsed.serverId);
      const liveTool = liveEntry?.tools.find(
        (tool) => tool.name === prefixedName,
      );
      if (
        liveEntry !== current ||
        liveEntry.client !== client ||
        liveTool !== known
      ) {
        throw markNotSent(
          new Error(
            `MCP server "${parsed.serverId}" changed while authorizing tool "${parsed.toolName}"`,
          ),
        );
      }
      state.dispatchedTool = known;
      state.dispatched = true;
      noteExternalWrite("mcp");
      return client.callTool({
        name: parsed.toolName,
        arguments: normalizedArgs,
      });
    };

    try {
      return await this.runRequest(entry, (current) => runAttempt(current));
    } catch (error) {
      if (!state.dispatched) {
        throw error;
      }
      const disconnectReason = classifyCallDisconnect(error, sessionId);
      if (!disconnectReason) {
        throw error;
      }
      const replayable =
        state.dispatchedTool !== undefined &&
        isToolCallReplayable(state.dispatchedTool, options);
      if (!replayable) {
        return this.handleNonReplayableDisconnect(
          entry,
          failedTransport,
          parsed.serverId,
          parsed.toolName,
          disconnectReason,
          error,
        );
      }
      const replacement = await this.reconnectExpiredSession(
        entry,
        failedTransport,
      );
      if (!replacement) {
        throw error;
      }
      if (!replacement.client) {
        throw new Error(
          `MCP server "${entry.id}" is not connected${
            replacement.error ? `: ${replacement.error}` : ""
          }`,
        );
      }
      return this.runRequest(replacement, (current) =>
        runAttempt(current, { reason: disconnectReason, cause: error }),
      );
    }
  }

  async readResource(serverId: string, uri: string): Promise<unknown> {
    if (!uri.startsWith("ui://")) {
      throw new Error(`Only ui:// MCP App resources can be read by this host`);
    }
    const entry = this.servers.get(serverId);
    if (!entry || !entry.client) {
      throw new Error(
        `MCP server "${serverId}" is not connected${
          entry?.error ? `: ${entry.error}` : ""
        }`,
      );
    }
    return this.withExpiredSessionRetry(entry, (current) => {
      if (typeof current.client.readResource === "function") {
        return current.client.readResource({ uri });
      }
      if (typeof current.client.request === "function") {
        return current.client.request({
          method: "resources/read",
          params: { uri },
        });
      }
      throw new Error(
        `MCP server "${serverId}" does not support resources/read`,
      );
    });
  }

  async readResourceForTool(
    prefixedName: string,
    uri: string,
  ): Promise<unknown> {
    const parsed = parseMcpToolName(prefixedName);
    if (!parsed) {
      throw new Error(
        `Tool name "${prefixedName}" does not look like an MCP tool (expected mcp__<server>__<tool>)`,
      );
    }
    return this.readResource(parsed.serverId, uri);
  }

  async stop(): Promise<void> {
    const task = this.reconfigureQueue.then(async () => {
      const entries = Array.from(this.servers.values());
      this.servers.clear();
      this.started = false;
      await Promise.all(entries.map((entry) => this.closeEntry(entry)));
    });
    this.reconfigureQueue = task.catch(() => {
      /* failures surface on the caller, not on the queue */
    });
    await task;
  }

  /**
   * `errors` holds a server's connection failure, or, for a server that is
   * still connected, why each of its tools left out of `tools` is unusable.
   */
  getStatus(): {
    configuredServers: string[];
    connectedServers: string[];
    totalTools: number;
    tools: Array<{ source: string; name: string; description: string }>;
    errors: Record<string, string>;
  } {
    const tools = this.getTools().map((t) => ({
      source: t.source,
      name: t.name,
      description: t.description,
    }));
    const errors: Record<string, string> = {};
    for (const entry of this.servers.values()) {
      if (entry.error) errors[entry.id] = entry.error;
      else if (entry.unusableTools?.length) {
        errors[entry.id] = entry.unusableTools.join(" ");
      }
    }
    return {
      configuredServers: this.configuredServers,
      connectedServers: this.connectedServers,
      totalTools: tools.length,
      tools,
      errors,
    };
  }

  getConnectErrorStatus(serverId: string): number | undefined {
    return this.servers.get(serverId)?.connectErrorStatus;
  }

  private shouldInjectFirstPartyIdentity(entry: ServerEntry): boolean {
    return this.firstPartyTrust(entry) !== null;
  }

  private firstPartyTrust(
    entry: ServerEntry,
  ): { orgId: string; appId: string; url: string } | null {
    if (entry.config.type !== "http" || entry.config.firstParty !== true) {
      return null;
    }
    const parsed = parseMergedKey(entry.id);
    if (parsed?.scope !== "org") return null;
    return {
      orgId: entry.config.firstPartyOrgId ?? parsed.owner,
      appId: entry.config.firstPartyAppId ?? parsed.name,
      url: entry.config.url,
    };
  }
}

function removeAuthorizationHeaders(headers: Record<string, string>): void {
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === "authorization") delete headers[key];
  }
}

function headersToRecord(value: unknown): Record<string, string> {
  if (!value) return {};
  if (typeof Headers !== "undefined" && value instanceof Headers) {
    return Object.fromEntries(value.entries());
  }
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value
        .filter((entry) => Array.isArray(entry) && entry.length >= 2)
        .map(([key, headerValue]) => [String(key), String(headerValue)]),
    );
  }
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(
        ([key, headerValue]) => [key, String(headerValue)],
      ),
    );
  }
  return {};
}

async function buildWorkspaceConnectionRequestInit(
  staticHeaders: Record<string, string>,
  rawInit: unknown,
  auth: McpWorkspaceConnectionAuth,
): Promise<RequestInit> {
  const init =
    rawInit && typeof rawInit === "object" ? (rawInit as RequestInit) : {};
  const headers = {
    ...headersToRecord(staticHeaders),
    ...headersToRecord(init.headers),
  };
  removeAuthorizationHeaders(headers);
  // Resolved per request so a refreshed token is used as soon as it exists.
  headers.Authorization = `Bearer ${await resolveWorkspaceConnectionMcpBearer(auth)}`;
  return { ...init, headers };
}

async function buildFirstPartyRequestInit(
  staticHeaders: Record<string, string>,
  rawInit: unknown,
  trust: { orgId: string; appId: string; url: string } | null,
): Promise<RequestInit> {
  const init =
    rawInit && typeof rawInit === "object" ? (rawInit as RequestInit) : {};
  const headers = {
    ...headersToRecord(staticHeaders),
    ...headersToRecord(init.headers),
  };
  removeAuthorizationHeaders(headers);
  const token = await mintFirstPartyMcpIdentityToken(trust).catch(() => null);
  if (token) headers.Authorization = `Bearer ${token}`;
  headers["x-agent-native-mcp-inline-apps"] = "1";
  return { ...init, headers };
}

function randomJti(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

const FIRST_PARTY_TRUST_TTL_MS = 60_000;
const FIRST_PARTY_TRUST_FAILURE_TTL_MS = 10_000;
const ORG_SIGNING_CONTEXT_TTL_MS = 60_000;

const firstPartyTrustCache = new Map<
  string,
  { ok: boolean; expiresAt: number }
>();
const orgSigningContextCache = new Map<
  string,
  { orgDomain?: string; orgSecret?: string; expiresAt: number }
>();

async function isFirstPartyTrustCached(trust: {
  orgId: string;
  appId: string;
  url: string;
}): Promise<boolean> {
  const key = `${trust.orgId}\n${trust.appId}\n${trust.url}`;
  const cached = firstPartyTrustCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.ok;
  const result = await isFirstPartyRemoteEndpointTrusted(
    trust.orgId,
    trust.appId,
    trust.url,
  );
  const ok = result.ok === true;
  firstPartyTrustCache.set(key, {
    ok,
    expiresAt:
      Date.now() +
      (ok ? FIRST_PARTY_TRUST_TTL_MS : FIRST_PARTY_TRUST_FAILURE_TTL_MS),
  });
  return ok;
}

async function resolveOrgSigningContext(orgId: string): Promise<{
  orgDomain?: string;
  orgSecret?: string;
}> {
  const cached = orgSigningContextCache.get(orgId);
  if (cached && cached.expiresAt > Date.now()) {
    return { orgDomain: cached.orgDomain, orgSecret: cached.orgSecret };
  }
  let orgDomain: string | undefined;
  let orgSecret: string | undefined;
  try {
    const { getOrgDomain, getOrgA2ASecret } = await import("../org/context.js");
    orgDomain = (await getOrgDomain(orgId)) ?? undefined;
    orgSecret = (await getOrgA2ASecret(orgId)) ?? undefined;
  } catch {
    // Global A2A_SECRET remains the hosted/common path.
  }
  orgSigningContextCache.set(orgId, {
    orgDomain,
    orgSecret,
    expiresAt: Date.now() + ORG_SIGNING_CONTEXT_TTL_MS,
  });
  return { orgDomain, orgSecret };
}

async function mintFirstPartyMcpIdentityToken(
  trust: { orgId: string; appId: string; url: string } | null,
): Promise<string | null> {
  if (!trust) return null;
  const [
    { getRequestOrgId, getRequestUserEmail },
    { getGlobalA2ASecret, signA2AOrganizationToken, signA2AToken },
  ] = await Promise.all([
    import("../server/request-context.js"),
    import("../a2a/client.js"),
  ]);
  const userEmail = getRequestUserEmail();
  const requestOrgId = getRequestOrgId();
  if (requestOrgId && requestOrgId !== trust.orgId) {
    return null;
  }
  const orgId = requestOrgId ?? trust.orgId;
  if (!orgId) return null;
  if (!(await isFirstPartyTrustCached({ ...trust, orgId }))) return null;

  const { orgDomain, orgSecret } = await resolveOrgSigningContext(orgId);
  if (!orgDomain?.trim()) return null;
  const extraClaims = {
    jti: randomJti(),
    scope: "mcp-connect",
    agent_native_first_party_mcp: true,
  };
  const audience = firstPartyMcpAudienceForUrl(trust.url);
  if (userEmail && requestOrgId && getGlobalA2ASecret()) {
    return signA2AToken(userEmail, orgDomain, undefined, {
      expiresIn: "5m",
      audience,
      preferGlobalSecret: true,
      extraClaims,
    });
  }
  return signA2AOrganizationToken(orgDomain, orgSecret, undefined, {
    expiresIn: "5m",
    audience,
    extraClaims,
  });
}

function firstPartyMcpAudienceForUrl(rawUrl: string): string | undefined {
  try {
    const url = new URL(rawUrl);
    const pathname = url.pathname.replace(/\/+$/, "");
    if (pathname.endsWith("/_agent-native/mcp")) {
      url.pathname = `${pathname.slice(0, -"/_agent-native/mcp".length)}/mcp`;
    } else {
      url.pathname = pathname.endsWith("/mcp") ? pathname : `${pathname}/mcp`;
    }
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/+$/, "");
  } catch {
    return undefined;
  }
}
