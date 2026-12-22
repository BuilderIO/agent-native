import { initializeWebMCPPolyfill } from "@mcp-b/webmcp-polyfill";

import { agentNativeToolTitle } from "../shared/agent-mcp-metadata.js";
import { agentNativePath } from "./api-path.js";
import { getBrowserTabId } from "./browser-tab-id.js";
import type {
  AgentNativeClientAction,
  AgentNativeClientActions,
  AgentNativeClientActionRuntime,
  AgentNativeHostCommandHandlers,
  AgentNativeHostContext,
  AgentNativeHostContextGetter,
  AgentNativeHostSession,
} from "./host-bridge.js";
import { scrubUrl } from "./url-scrub.js";

export interface AgentNativeWebMcpToolAnnotations {
  readOnlyHint?: boolean;
  untrustedContentHint?: boolean;
}

export interface AgentNativeWebMcpTool {
  name: string;
  title?: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  origin?: string;
  annotations?: AgentNativeWebMcpToolAnnotations;
}

export interface AgentNativeWebMcpToolExecutionOptions {
  signal?: AbortSignal;
}

export type AgentNativeWebMcpToolResult =
  | string
  | number
  | boolean
  | null
  | AgentNativeWebMcpToolResult[]
  | { [key: string]: AgentNativeWebMcpToolResult };

export interface AgentNativeWebMcpClient {
  readonly supported: boolean;
  listTools(options?: {
    fromOrigins?: string[];
  }): Promise<AgentNativeWebMcpTool[]>;
  executeTool(
    tool: Pick<AgentNativeWebMcpTool, "name" | "origin">,
    input?: unknown,
    options?: AgentNativeWebMcpToolExecutionOptions,
  ): Promise<AgentNativeWebMcpToolResult>;
  executeListedTool(
    tool: AgentNativeWebMcpTool,
    input?: unknown,
    options?: AgentNativeWebMcpToolExecutionOptions,
  ): Promise<AgentNativeWebMcpToolResult>;
  onToolChange?(listener: () => void): () => void;
}

export class AgentNativeWebMcpUnsupportedError extends Error {
  constructor() {
    super("WebMCP is not supported by this browser or document");
    this.name = "AgentNativeWebMcpUnsupportedError";
  }
}

interface NativeModelContext {
  readonly __isWebMCPPolyfill?: boolean;
  registerTool(
    tool: NativeContextTool,
    options?: NativeRegisterToolOptions,
  ): Promise<void>;
  getTools(options?: {
    fromOrigins?: string[];
  }): Promise<NativeRegisteredTool[]>;
  executeTool(
    tool: NativeRegisteredTool,
    inputObject?: string | Record<string, unknown>,
    options?: AgentNativeWebMcpToolExecutionOptions,
  ): Promise<unknown>;
  codexExecuteTool?: (...args: unknown[]) => unknown;
  codexGetTools?: (...args: unknown[]) => unknown;
  addEventListener?(type: "toolchange", listener: EventListener): void;
  removeEventListener?(type: "toolchange", listener: EventListener): void;
}

interface NativeContextDocument extends Document {
  readonly defaultView:
    | (Document["defaultView"] & {
        ModelContext?: { prototype?: NativeModelContext };
      })
    | null;
  modelContext?: NativeModelContext;
}

interface NativeContextToolExecuteOptions {
  signal: AbortSignal;
}

interface NativeContextTool {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: AgentNativeWebMcpToolAnnotations;
  execute: (
    input: Record<string, unknown>,
    options?: NativeContextToolExecuteOptions,
  ) => string | Promise<string>;
}

interface NativeRegisterToolOptions {
  exposedTo?: string[];
  signal?: AbortSignal;
}

interface NativeRegisteredTool {
  name: string;
  title?: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  window: Window;
  origin: string;
  annotations?: unknown;
}

const DEFAULT_INPUT_CHARS = 500_000;
const DEFAULT_RESULT_CHARS = 500_000;
const DEFAULT_SCHEMA_CHARS = 50_000;
const DEFAULT_DESCRIPTION_CHARS = 2_000;
const DEFAULT_TOOL_COUNT = 100;
const DEFAULT_MANIFEST_CHARS = 500_000;
const TOOL_NAME_RE = /^[A-Za-z0-9_.-]{1,128}$/;
const EMPTY_INPUT_SCHEMA = {
  type: "object",
  properties: {},
  additionalProperties: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getDocument(
  targetDocument: Document | undefined,
): NativeContextDocument | undefined {
  if (targetDocument) return targetDocument as NativeContextDocument;
  if (typeof document === "undefined") return undefined;
  return document as NativeContextDocument;
}

function getModelContext(
  targetDocument: Document | undefined,
): NativeModelContext | undefined {
  const value = getDocument(targetDocument)?.modelContext;
  if (!value || typeof value !== "object") return undefined;
  if (
    typeof value.registerTool !== "function" ||
    typeof value.getTools !== "function" ||
    typeof value.executeTool !== "function"
  ) {
    return undefined;
  }
  return value;
}

const WEBMCP_STATUS_KEY = "__agentNativeWebMcpStatus";

export type AgentNativeWebMcpRegistrationState =
  | "registering"
  | "ready"
  | "failed";

export interface AgentNativeWebMcpStatus {
  state: AgentNativeWebMcpRegistrationState;
  registered: number;
  total: number;
  error?: string;
}

const registrationStatuses = new WeakMap<
  object,
  Map<symbol, AgentNativeWebMcpStatus>
>();

function statusHost(
  targetDocument: Document | undefined,
): Record<string, unknown> | undefined {
  const view = getDocument(targetDocument)?.defaultView;
  if (view) return view as unknown as Record<string, unknown>;
  if (typeof window === "undefined") return undefined;
  return window as unknown as Record<string, unknown>;
}

function publishRegistrationStatus(
  targetDocument: Document | undefined,
  registrationId: symbol,
  status: AgentNativeWebMcpStatus | undefined,
): void {
  const host = statusHost(targetDocument);
  if (!host) return;
  let statuses = host[WEBMCP_STATUS_KEY]
    ? registrationStatuses.get(host)
    : undefined;
  if (!statuses) registrationStatuses.delete(host);
  if (!status) {
    statuses?.delete(registrationId);
    if (!statuses?.size) {
      registrationStatuses.delete(host);
      delete host[WEBMCP_STATUS_KEY];
      const helper = host[WEBMCP_HELPER_KEY];
      if (isRecord(helper) && registrationOwnedHelpers.has(helper)) {
        helperDisposers.get(helper)?.();
        delete host[WEBMCP_HELPER_KEY];
      }
      settleReadyWaiters(host, {
        state: "failed",
        registered: 0,
        total: 0,
        error: "WebMCP registration stopped",
      });
      return;
    }
  } else {
    if (!statuses) {
      statuses = new Map();
      registrationStatuses.set(host, statuses);
    }
    statuses.set(registrationId, { ...status });
  }

  const records = [...statuses.values()];
  const failed = records.find((record) => record.state === "failed");
  const registering = records.some((record) => record.state === "registering");
  const next = {
    state: failed ? "failed" : registering ? "registering" : "ready",
    registered: records.reduce((sum, record) => sum + record.registered, 0),
    total: records.reduce((sum, record) => sum + record.total, 0),
    ...(failed?.error ? { error: failed.error } : {}),
  } satisfies AgentNativeWebMcpStatus;
  host[WEBMCP_STATUS_KEY] = next;
  if (next.state !== "registering") settleReadyWaiters(host, next);
}

const readyWaiters = new WeakMap<
  object,
  Set<(status: AgentNativeWebMcpStatus) => void>
>();

function settleReadyWaiters(
  host: object,
  status: AgentNativeWebMcpStatus,
): void {
  const waiters = readyWaiters.get(host);
  if (!waiters) return;
  readyWaiters.delete(host);
  waiters.forEach((resolve) => resolve(status));
}

function waitForSettledStatus(host: object): Promise<AgentNativeWebMcpStatus> {
  return new Promise((resolve) => {
    let waiters = readyWaiters.get(host);
    if (!waiters) {
      waiters = new Set();
      readyWaiters.set(host, waiters);
    }
    waiters.add(resolve);
  });
}

export function getAgentNativeWebMcpStatus(
  targetDocument?: Document,
): AgentNativeWebMcpStatus | undefined {
  const value = statusHost(targetDocument)?.[WEBMCP_STATUS_KEY];
  return isRecord(value)
    ? (value as unknown as AgentNativeWebMcpStatus)
    : undefined;
}

export function initializeAgentNativeWebMcp(): boolean {
  if (typeof Object.hasOwn !== "function") {
    Object.defineProperty(Object, "hasOwn", {
      configurable: true,
      writable: true,
      value: (object: object, key: PropertyKey) =>
        Object.prototype.hasOwnProperty.call(object, key),
    });
  }
  if (isAgentNativeWebMcpSupported()) return true;
  if (typeof window === "undefined") return false;
  withThrottledPolyfillScans(() => initializeWebMCPPolyfill());
  return isAgentNativeWebMcpSupported();
}

const POLYFILL_SCAN_INTERVAL_MS = 500;

/**
 * The polyfill's declarative-form support rescans the whole document on every
 * mutation batch, a full-DOM walk per frame while a transcript streams. Its
 * callback ignores the records, so batches can coalesce into one idle scan per
 * POLYFILL_SCAN_INTERVAL_MS. Only observers created during initialization are
 * throttled; a shadow root observed later still scans directly.
 */
function withThrottledPolyfillScans(initialize: () => void): void {
  const NativeMutationObserver = globalThis.MutationObserver;
  if (typeof NativeMutationObserver !== "function") {
    initialize();
    return;
  }
  class ThrottledMutationObserver extends NativeMutationObserver {
    private readonly cancelScan: () => void;
    constructor(callback: MutationCallback) {
      let observer: MutationObserver | undefined;
      const scan = throttledIdleTask(() => {
        if (observer) callback([], observer);
      });
      super((_records, self) => {
        observer = self;
        scan.schedule();
      });
      this.cancelScan = scan.cancel;
    }
    override disconnect(): void {
      this.cancelScan();
      super.disconnect();
    }
  }
  globalThis.MutationObserver = ThrottledMutationObserver;
  try {
    initialize();
  } finally {
    globalThis.MutationObserver = NativeMutationObserver;
  }
}

function throttledIdleTask(task: () => void): {
  schedule: () => void;
  cancel: () => void;
} {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let idle: number | undefined;
  const run = () => {
    idle = undefined;
    task();
  };
  return {
    schedule() {
      if (timer !== undefined || idle !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (typeof requestIdleCallback === "function") {
          idle = requestIdleCallback(run, {
            timeout: POLYFILL_SCAN_INTERVAL_MS,
          });
        } else {
          run();
        }
      }, POLYFILL_SCAN_INTERVAL_MS);
    },
    cancel() {
      if (timer !== undefined) clearTimeout(timer);
      if (idle !== undefined && typeof cancelIdleCallback === "function") {
        cancelIdleCallback(idle);
      }
      timer = undefined;
      idle = undefined;
    },
  };
}

export function isAgentNativeWebMcpSupported(
  targetDocument?: Document,
): boolean {
  return Boolean(getModelContext(targetDocument));
}

function jsonLength(value: unknown, label: string, maxChars: number): number {
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new Error(`${label} must be JSON-serializable`);
  }
  if (serialized === undefined) {
    throw new Error(`${label} must be JSON-serializable`);
  }
  if (serialized.length > maxChars) {
    throw new Error(`${label} exceeds the ${maxChars}-character limit`);
  }
  return serialized.length;
}

function normalizeTool(
  tool: NativeRegisteredTool,
  options: Required<
    Pick<
      AgentNativeWebMcpClientOptions,
      "maxDescriptionChars" | "maxSchemaChars" | "maxToolCount"
    >
  >,
): AgentNativeWebMcpTool {
  if (!tool || typeof tool !== "object") {
    throw new Error("WebMCP returned an invalid tool descriptor");
  }
  if (typeof tool.name !== "string" || !TOOL_NAME_RE.test(tool.name)) {
    throw new Error("WebMCP returned a tool with an invalid name");
  }
  if (
    typeof tool.description !== "string" ||
    !tool.description.trim() ||
    tool.description.length > options.maxDescriptionChars
  ) {
    throw new Error(`WebMCP tool "${tool.name}" has an invalid description`);
  }
  if (
    tool.title !== undefined &&
    (typeof tool.title !== "string" ||
      tool.title.length > options.maxDescriptionChars)
  ) {
    throw new Error(`WebMCP tool "${tool.name}" has an invalid title`);
  }
  let inputSchema = tool.inputSchema as unknown;
  if (typeof inputSchema === "string") {
    try {
      inputSchema = JSON.parse(inputSchema);
    } catch {
      throw new Error(`WebMCP tool "${tool.name}" has an invalid input schema`);
    }
  }
  if (inputSchema !== undefined) {
    if (!isRecord(inputSchema)) {
      throw new Error(`WebMCP tool "${tool.name}" has an invalid input schema`);
    }
    jsonLength(
      inputSchema,
      `WebMCP tool "${tool.name}" input schema`,
      options.maxSchemaChars,
    );
  }
  if (tool.origin !== undefined && typeof tool.origin !== "string") {
    throw new Error(`WebMCP tool "${tool.name}" has an invalid origin`);
  }
  const annotations = normalizeAnnotations(tool.annotations, tool.name);
  return {
    name: tool.name,
    ...(tool.title ? { title: tool.title } : {}),
    description: tool.description,
    ...(isRecord(inputSchema) ? { inputSchema } : {}),
    ...(tool.origin ? { origin: tool.origin } : {}),
    ...(annotations ? { annotations } : {}),
  };
}

function normalizeAnnotations(
  value: unknown,
  toolName: string,
): AgentNativeWebMcpToolAnnotations | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    throw new Error(`WebMCP tool "${toolName}" has invalid annotations`);
  }
  const annotations: AgentNativeWebMcpToolAnnotations = {};
  for (const key of ["readOnlyHint", "untrustedContentHint"] as const) {
    if (value[key] !== undefined && typeof value[key] !== "boolean") {
      throw new Error(`WebMCP tool "${toolName}" has invalid annotations`);
    }
    if (typeof value[key] === "boolean") annotations[key] = value[key];
  }
  return Object.keys(annotations).length ? annotations : undefined;
}

function toolKey(tool: Pick<AgentNativeWebMcpTool, "name" | "origin">): string {
  return `${tool.origin ?? ""}\u0000${tool.name}`;
}

function normalizeToolResult(
  value: unknown,
  label: string,
  maxChars: number,
): AgentNativeWebMcpToolResult {
  if (typeof value === "string") {
    if (value.length > maxChars) {
      throw new Error(`${label} exceeds the ${maxChars}-character limit`);
    }
    return value;
  }
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new Error(`${label} must be JSON-serializable`);
  }
  if (serialized === undefined) {
    throw new Error(`${label} must be JSON-serializable`);
  }
  if (serialized.length > maxChars) {
    throw new Error(`${label} exceeds the ${maxChars}-character limit`);
  }
  return JSON.parse(serialized) as AgentNativeWebMcpToolResult;
}

export interface AgentNativeWebMcpClientOptions {
  document?: Document;
  fromOrigins?: string[];
  maxInputChars?: number;
  maxResultChars?: number;
  maxSchemaChars?: number;
  maxDescriptionChars?: number;
  maxToolCount?: number;
  maxManifestChars?: number;
}

interface NativeToolBinding {
  context: NativeModelContext;
  tool: NativeRegisteredTool;
  fromOrigins?: string[];
}

const webMcpClientContextGetters = new WeakMap<
  AgentNativeWebMcpClient,
  () => NativeModelContext | undefined
>();
const webMcpClientListingContexts = new WeakMap<
  AgentNativeWebMcpClient,
  NativeModelContext
>();

export function createAgentNativeWebMcpClient(
  options: AgentNativeWebMcpClientOptions = {},
): AgentNativeWebMcpClient {
  if (!options.document) initializeAgentNativeWebMcp();
  const getCurrentModelContext = () => getModelContext(options.document);
  const initialModelContext = getCurrentModelContext();
  const defaultFromOrigins = options.fromOrigins;
  const limits = {
    maxInputChars: options.maxInputChars ?? DEFAULT_INPUT_CHARS,
    maxResultChars: options.maxResultChars ?? DEFAULT_RESULT_CHARS,
    maxSchemaChars: options.maxSchemaChars ?? DEFAULT_SCHEMA_CHARS,
    maxDescriptionChars:
      options.maxDescriptionChars ?? DEFAULT_DESCRIPTION_CHARS,
    maxToolCount: options.maxToolCount ?? DEFAULT_TOOL_COUNT,
    maxManifestChars: options.maxManifestChars ?? DEFAULT_MANIFEST_CHARS,
  };
  const listedNativeTools = new WeakMap<object, NativeToolBinding>();
  type ToolChangeSubscription = {
    context: NativeModelContext | undefined;
    handler: EventListener;
  };
  const toolChangeSubscriptions = new Set<ToolChangeSubscription>();

  function syncToolChangeListeners(): void {
    const currentContext = getCurrentModelContext();
    for (const subscription of toolChangeSubscriptions) {
      if (subscription.context === currentContext) continue;
      subscription.context?.removeEventListener?.(
        "toolchange",
        subscription.handler,
      );
      currentContext?.addEventListener?.("toolchange", subscription.handler);
      subscription.context = currentContext;
    }
  }

  function requireModelContext(): NativeModelContext {
    const context = getCurrentModelContext();
    if (!context) throw new AgentNativeWebMcpUnsupportedError();
    return context;
  }

  async function listTools(
    listOptions: { fromOrigins?: string[] } = {},
  ): Promise<AgentNativeWebMcpTool[]> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const context = requireModelContext();
      syncToolChangeListeners();
      const fromOrigins = listOptions.fromOrigins ?? defaultFromOrigins;
      let result: NativeRegisteredTool[];
      try {
        result = fromOrigins
          ? await context.getTools({ fromOrigins })
          : await context.getTools();
      } catch (error) {
        if (context !== getCurrentModelContext()) continue;
        throw error;
      }
      if (context !== getCurrentModelContext()) continue;
      if (!Array.isArray(result)) {
        throw new Error("WebMCP returned an invalid tool list");
      }
      if (result.length > limits.maxToolCount) {
        throw new Error(
          `WebMCP returned more than the ${limits.maxToolCount}-tool limit`,
        );
      }
      const normalizedTools = result.map((tool) => normalizeTool(tool, limits));
      jsonLength(
        normalizedTools,
        "WebMCP tool manifest",
        limits.maxManifestChars,
      );
      const seenKeys = new Set<string>();
      normalizedTools.forEach((tool) => {
        const key = toolKey(tool);
        if (seenKeys.has(key)) {
          throw new Error(
            `WebMCP returned duplicate tool "${tool.name}" for origin "${tool.origin ?? ""}"`,
          );
        }
        seenKeys.add(key);
      });
      normalizedTools.forEach((tool, index) => {
        listedNativeTools.set(tool, {
          context,
          tool: result[index],
          ...(fromOrigins ? { fromOrigins: [...fromOrigins] } : {}),
        });
      });
      webMcpClientListingContexts.set(client, context);
      return normalizedTools;
    }
    throw new Error("WebMCP page context changed during tool listing");
  }

  function findListedNativeTool(
    tools: AgentNativeWebMcpTool[],
    tool: Pick<AgentNativeWebMcpTool, "name" | "origin">,
  ): NativeToolBinding | undefined {
    const matches = tools.filter(
      (candidate) =>
        candidate.name === tool.name &&
        (!tool.origin || candidate.origin === tool.origin),
    );
    if (matches.length > 1 && !tool.origin) {
      throw new Error(
        `WebMCP tool "${tool.name}" is exposed by multiple origins; origin is required`,
      );
    }
    const listedTool = matches[0];
    return listedTool ? listedNativeTools.get(listedTool) : undefined;
  }

  async function executeNativeTool(
    tool: Pick<AgentNativeWebMcpTool, "name">,
    binding: NativeToolBinding,
    input: unknown,
    executionOptions: AgentNativeWebMcpToolExecutionOptions,
  ): Promise<AgentNativeWebMcpToolResult> {
    if (input === null || !isRecord(input)) {
      throw new Error(`WebMCP tool "${tool.name}" input must be an object`);
    }
    jsonLength(input, `WebMCP tool "${tool.name}" input`, limits.maxInputChars);
    const { context, tool: nativeTool } = binding;
    const nativeMethod = getDocument(options.document)?.defaultView
      ?.ModelContext?.prototype?.executeTool;
    const usesLegacyChrome =
      context.executeTool === nativeMethod &&
      nativeMethod.length === 2 &&
      typeof context.codexExecuteTool !== "function" &&
      typeof context.codexGetTools !== "function";
    const result = await context.executeTool(
      nativeTool,
      context.__isWebMCPPolyfill === true || usesLegacyChrome
        ? JSON.stringify(input)
        : input,
      executionOptions,
    );
    return normalizeToolResult(
      result,
      `WebMCP tool "${tool.name}" result`,
      limits.maxResultChars,
    );
  }

  async function executeTool(
    tool: Pick<AgentNativeWebMcpTool, "name" | "origin">,
    input: unknown = {},
    executionOptions: AgentNativeWebMcpToolExecutionOptions = {},
    listOptions: { fromOrigins?: string[] } = {},
  ): Promise<AgentNativeWebMcpToolResult> {
    requireModelContext();
    if (!tool || typeof tool.name !== "string" || !tool.name.trim()) {
      throw new Error("A WebMCP tool name is required");
    }

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const listedTools = await listTools(listOptions);
      const binding = findListedNativeTool(listedTools, tool);
      if (!binding) {
        throw new Error(`WebMCP tool "${tool.name}" is no longer available`);
      }
      if (binding.context === requireModelContext()) {
        return executeNativeTool(tool, binding, input, executionOptions);
      }
    }
    throw new Error("WebMCP page context changed during tool execution");
  }

  async function executeListedTool(
    tool: AgentNativeWebMcpTool,
    input: unknown = {},
    executionOptions: AgentNativeWebMcpToolExecutionOptions = {},
  ): Promise<AgentNativeWebMcpToolResult> {
    if (!tool || typeof tool.name !== "string" || !tool.name.trim()) {
      throw new Error("A WebMCP tool name is required");
    }
    const binding = listedNativeTools.get(tool);
    if (!binding) {
      throw new Error(
        `WebMCP tool "${tool.name}" was not returned by a live listing`,
      );
    }
    if (binding.context !== getCurrentModelContext()) {
      return executeTool(tool, input, executionOptions, {
        fromOrigins: binding.fromOrigins,
      });
    }
    return executeNativeTool(tool, binding, input, executionOptions);
  }

  const client: AgentNativeWebMcpClient = {
    get supported() {
      return Boolean(getCurrentModelContext());
    },
    listTools,
    executeTool,
    executeListedTool,
    ...(initialModelContext?.addEventListener
      ? {
          onToolChange(listener) {
            const handler: EventListener = () => listener();
            const subscription: ToolChangeSubscription = {
              context: undefined,
              handler,
            };
            toolChangeSubscriptions.add(subscription);
            syncToolChangeListeners();
            return () => {
              if (!toolChangeSubscriptions.delete(subscription)) return;
              subscription.context?.removeEventListener?.(
                "toolchange",
                subscription.handler,
              );
              subscription.context = undefined;
            };
          },
        }
      : {}),
  };
  webMcpClientContextGetters.set(client, getCurrentModelContext);
  return client;
}

const WEBMCP_HELPER_KEY = "__agentNativeWebMcp";
const registrationOwnedHelpers = new WeakSet<object>();
const helperDisposers = new WeakMap<object, () => void>();
const HELPER_MAX_ATTEMPTS = 10;
const HELPER_MAX_OUTCOMES = 200;
const HELPER_DEFAULT_WAIT_MS = 20_000;
const HELPER_SUMMARY_DESCRIPTION_CHARS = 240;
const STALE_DESCRIPTOR_RE =
  /RegisteredTool must be an object|not found in registry|^Tool not found|^Tool unregistered|no longer available|not returned by a live listing/i;
const ACTION_FAILURE_RE = /Tool was executed|invocation failed/i;

function isStaleDescriptorError(message: string): boolean {
  return !ACTION_FAILURE_RE.test(message) && STALE_DESCRIPTOR_RE.test(message);
}

export interface AgentNativeWebMcpToolSummary {
  name: string;
  title?: string;
  description: string;
  required: string[];
  readOnly: boolean;
  origin?: string;
}

export type AgentNativeWebMcpCallFailureCode =
  | "unsupported"
  | "registering"
  | "not-registered"
  | "execution-failed";

export type AgentNativeWebMcpCallOutcome =
  | {
      id: string;
      state: "done";
      ok: true;
      tool: string;
      attempts: number;
      result: unknown;
    }
  | {
      id: string;
      state: "done";
      ok: false;
      tool: string;
      attempts: number;
      code: AgentNativeWebMcpCallFailureCode;
      error: string;
      status?: AgentNativeWebMcpStatus;
    }
  | {
      id: string;
      state: "pending";
      tool: string;
      status?: AgentNativeWebMcpStatus;
    }
  | { id: string; state: "unknown" };

export interface AgentNativeWebMcpPageHelper {
  status(): AgentNativeWebMcpStatus | undefined;
  ready(options?: { waitMs?: number }): Promise<AgentNativeWebMcpStatus>;
  tools(filter?: string | RegExp): Promise<AgentNativeWebMcpToolSummary[]>;
  describe(
    name: string,
    origin?: string,
  ): Promise<AgentNativeWebMcpTool | undefined>;
  call(
    name: string,
    args?: Record<string, unknown>,
    options?: { waitMs?: number; origin?: string },
  ): Promise<AgentNativeWebMcpCallOutcome>;
  result(id: string): AgentNativeWebMcpCallOutcome;
}

function parseToolResult(value: AgentNativeWebMcpToolResult): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!/^[[{]/.test(trimmed)) return value;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return value;
  }
}

function toolMatches(
  tool: AgentNativeWebMcpTool,
  filter: string | RegExp | undefined,
): boolean {
  if (filter === undefined) return true;
  const haystack = `${tool.name} ${tool.title ?? ""} ${tool.description}`;
  if (filter instanceof RegExp) {
    const pattern = new RegExp(
      filter.source,
      filter.flags.replace(/[gy]/g, ""),
    );
    return pattern.test(tool.name) || pattern.test(haystack);
  }
  return haystack.toLowerCase().includes(filter.toLowerCase());
}

function summarizeTool(
  tool: AgentNativeWebMcpTool,
): AgentNativeWebMcpToolSummary {
  const required = tool.inputSchema?.required;
  return {
    name: tool.name,
    ...(tool.title ? { title: tool.title } : {}),
    description:
      tool.description.length > HELPER_SUMMARY_DESCRIPTION_CHARS
        ? `${tool.description.slice(0, HELPER_SUMMARY_DESCRIPTION_CHARS - 1)}…`
        : tool.description,
    required: Array.isArray(required)
      ? required.filter((key): key is string => typeof key === "string")
      : [],
    readOnly: tool.annotations?.readOnlyHint === true,
    ...(tool.origin ? { origin: tool.origin } : {}),
  };
}

function settleWithin<T>(
  promise: Promise<T>,
  waitMs: number,
): Promise<{ settled: true; value: T } | { settled: false }> {
  if (waitMs <= 0) return Promise.resolve({ settled: false });
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ settled: false }), waitMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve({ settled: true, value });
      },
      () => {
        clearTimeout(timer);
        resolve({ settled: false });
      },
    );
  });
}

export function createAgentNativeWebMcpPageHelper(options?: {
  document?: Document;
}): AgentNativeWebMcpPageHelper {
  const targetDocument = options?.document;
  const host = statusHost(targetDocument);
  const client = createAgentNativeWebMcpClient({
    ...(targetDocument ? { document: targetDocument } : {}),
    maxToolCount: 1_000,
    maxDescriptionChars: 10_000,
  });
  const outcomes = new Map<string, AgentNativeWebMcpCallOutcome>();
  let sequence = 0;
  let listing: AgentNativeWebMcpTool[] | undefined;
  let inflight: Promise<AgentNativeWebMcpTool[]> | undefined;
  let listingGeneration = 0;
  const cacheable = typeof client.onToolChange === "function";
  const getClientModelContext = webMcpClientContextGetters.get(client);
  let listingContext = getClientModelContext?.();
  const invalidateListing = () => {
    listing = undefined;
    inflight = undefined;
    listingGeneration += 1;
  };
  const unsubscribe = cacheable
    ? client.onToolChange?.(invalidateListing)
    : undefined;
  const pageOrigin =
    getDocument(targetDocument)?.defaultView?.location?.origin ??
    (typeof location === "undefined" ? undefined : location.origin);
  const supportsToolChange = () =>
    typeof getClientModelContext?.()?.addEventListener === "function";
  async function list(origin?: string): Promise<AgentNativeWebMcpTool[]> {
    if (origin && origin !== pageOrigin) {
      return client.listTools({ fromOrigins: [origin] });
    }
    const currentContext = getClientModelContext?.();
    if (currentContext !== listingContext) {
      listingContext = currentContext;
      invalidateListing();
    }
    if (!cacheable || !supportsToolChange()) return client.listTools();
    if (listing) return listing;
    if (inflight) return inflight;
    let request!: Promise<AgentNativeWebMcpTool[]>;
    request = (async () => {
      let generation = listingGeneration;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const tools = await client.listTools();
        const listedContext = webMcpClientListingContexts.get(client);
        const currentContext = getClientModelContext?.();
        if (listedContext !== currentContext) {
          listingContext = currentContext;
          listing = undefined;
          listingGeneration += 1;
          generation = listingGeneration;
          continue;
        }
        listingContext = currentContext;
        if (generation === listingGeneration) listing = tools;
        if (inflight === request) inflight = undefined;
        return tools;
      }
      if (inflight === request) inflight = undefined;
      throw new Error("WebMCP page context changed during tool listing");
    })();
    request.catch(() => {
      if (inflight === request) inflight = undefined;
    });
    inflight = request;
    return request;
  }
  function remember(id: string, outcome: AgentNativeWebMcpCallOutcome): void {
    outcomes.set(id, outcome);
    while (outcomes.size > HELPER_MAX_OUTCOMES) {
      const oldest = outcomes.keys().next().value;
      if (oldest === undefined) break;
      outcomes.delete(oldest);
    }
  }

  const status = () => getAgentNativeWebMcpStatus(targetDocument);

  async function ready(readyOptions?: {
    waitMs?: number;
  }): Promise<AgentNativeWebMcpStatus> {
    const current = status();
    if (current && current.state !== "registering") return current;
    const none: AgentNativeWebMcpStatus = {
      state: "failed",
      registered: 0,
      total: 0,
      error: "No WebMCP registration is active on this page",
    };
    if (!host) return none;
    const settled = await settleWithin(
      waitForSettledStatus(host),
      readyOptions?.waitMs ?? HELPER_DEFAULT_WAIT_MS,
    );
    if (settled.settled) return settled.value;
    return status() ?? none;
  }

  async function run(
    id: string,
    name: string,
    args: Record<string, unknown>,
    waitMs: number,
    origin: string | undefined,
  ): Promise<AgentNativeWebMcpCallOutcome> {
    if (!client.supported) {
      return {
        id,
        state: "done",
        ok: false,
        tool: name,
        attempts: 0,
        code: "unsupported",
        error: "document.modelContext is not available on this page",
      };
    }
    const settledStatus = await ready({ waitMs });
    let attempts = 0;
    let lastError = "";
    for (; attempts < HELPER_MAX_ATTEMPTS; attempts += 1) {
      let tools: AgentNativeWebMcpTool[];
      try {
        tools = await list(origin);
      } catch (error) {
        return {
          id,
          state: "done",
          ok: false,
          tool: name,
          attempts: attempts + 1,
          code: "execution-failed",
          error: error instanceof Error ? error.message : String(error),
          ...(status() ? { status: status() } : {}),
        };
      }
      const matches = tools.filter(
        (candidate) =>
          candidate.name === name && (!origin || candidate.origin === origin),
      );
      if (matches.length > 1) {
        return {
          id,
          state: "done",
          ok: false,
          tool: name,
          attempts: attempts + 1,
          code: "execution-failed",
          error: `"${name}" is exposed by multiple origins (${matches
            .map((candidate) => candidate.origin ?? "")
            .join(", ")}); pass { origin }`,
          ...(status() ? { status: status() } : {}),
        };
      }
      const tool = matches[0];
      if (!tool) {
        const current = status() ?? settledStatus;
        const registering = current.state === "registering";
        invalidateListing();
        return {
          id,
          state: "done",
          ok: false,
          tool: name,
          attempts: attempts + 1,
          code: registering ? "registering" : "not-registered",
          error: registering
            ? `"${name}" is not registered yet (${current.registered}/${current.total}); call again`
            : `"${name}" is not a tool on this page (${tools.length} listed)`,
          status: current,
        };
      }
      try {
        const result = await client.executeListedTool(tool, args);
        return {
          id,
          state: "done",
          ok: true,
          tool: name,
          attempts: attempts + 1,
          result: parseToolResult(result),
        };
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        if (isStaleDescriptorError(lastError)) {
          invalidateListing();
          continue;
        }
        attempts += 1;
        break;
      }
    }
    return {
      id,
      state: "done",
      ok: false,
      tool: name,
      attempts,
      code: "execution-failed",
      error: lastError,
      ...(status() ? { status: status() } : {}),
    };
  }

  const helper: AgentNativeWebMcpPageHelper = {
    status,
    ready,
    async tools(filter) {
      if (!client.supported) return [];
      const listed = await list();
      return listed
        .filter((tool) => toolMatches(tool, filter))
        .map(summarizeTool);
    },
    async describe(name, origin) {
      if (!client.supported) return undefined;
      const listed = await list(origin);
      return listed.find(
        (tool) => tool.name === name && (!origin || tool.origin === origin),
      );
    },
    async call(name, args = {}, callOptions) {
      const id = `webmcp-call-${++sequence}`;
      const waitMs = callOptions?.waitMs ?? HELPER_DEFAULT_WAIT_MS;
      remember(id, { id, state: "pending", tool: name });
      const promise = run(id, name, args, waitMs, callOptions?.origin)
        .catch(
          (error): AgentNativeWebMcpCallOutcome => ({
            id,
            state: "done",
            ok: false,
            tool: name,
            attempts: 0,
            code: "execution-failed",
            error: error instanceof Error ? error.message : String(error),
          }),
        )
        .then((outcome) => {
          remember(id, outcome);
          return outcome;
        });
      const settled = await settleWithin(promise, waitMs);
      if (settled.settled) return settled.value;
      const current = status();
      return {
        id,
        state: "pending",
        tool: name,
        ...(current ? { status: current } : {}),
      };
    },
    result(id) {
      return outcomes.get(id) ?? { id, state: "unknown" };
    },
  };
  if (unsubscribe) helperDisposers.set(helper, unsubscribe);
  return helper;
}

export function installAgentNativeWebMcpPageHelper(options?: {
  document?: Document;
}): AgentNativeWebMcpPageHelper | undefined {
  return installPageHelper(options?.document, false);
}

function installPageHelper(
  targetDocument: Document | undefined,
  ownedByRegistration: boolean,
): AgentNativeWebMcpPageHelper | undefined {
  const host = statusHost(targetDocument);
  if (!host) return undefined;
  const existing = host[WEBMCP_HELPER_KEY];
  if (isRecord(existing) && typeof existing.call === "function") {
    return existing as unknown as AgentNativeWebMcpPageHelper;
  }
  const helper = createAgentNativeWebMcpPageHelper(
    targetDocument ? { document: targetDocument } : undefined,
  );
  host[WEBMCP_HELPER_KEY] = helper;
  if (ownedByRegistration) registrationOwnedHelpers.add(helper);
  return helper;
}

export function getAgentNativeWebMcpPageHelper(
  targetDocument?: Document,
): AgentNativeWebMcpPageHelper | undefined {
  const value = statusHost(targetDocument)?.[WEBMCP_HELPER_KEY];
  return isRecord(value) && typeof value.call === "function"
    ? (value as unknown as AgentNativeWebMcpPageHelper)
    : undefined;
}

export interface AgentNativeWebMcpApprovalRequest {
  action: AgentNativeClientAction;
  args: unknown;
  context: AgentNativeHostContext;
  session: AgentNativeHostSession;
}

type AgentNativeWebMcpActionManifest = Omit<AgentNativeClientAction, "run">;

export interface AgentNativeWebMcpRegistrationOptions {
  actions: AgentNativeClientActions;
  document?: Document;
  enabled?: boolean;
  exposedTo?: string[];
  getContext?: AgentNativeHostContextGetter;
  session?: string | Partial<AgentNativeHostSession>;
  origin?: string;
  commands?: AgentNativeHostCommandHandlers;
  approve?: (
    request: AgentNativeWebMcpApprovalRequest,
    signal?: AbortSignal,
  ) => boolean | Promise<boolean>;
  maxInputChars?: number;
  maxResultChars?: number;
  maxSchemaChars?: number;
  maxDescriptionChars?: number;
  maxToolCount?: number;
  maxManifestChars?: number;
}

export interface AgentNativeWebMcpRegistration {
  readonly supported: boolean;
  readonly registered: number;
  start(): Promise<void>;
  stop(): void;
}

interface AgentNativeServerActionManifest {
  name: string;
  title?: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  readOnly?: boolean;
}

export function createAgentNativeServerActionWebMcpRegistration(options?: {
  document?: Document;
  fetch?: typeof fetch;
  excludeActionNames?: readonly string[];
}): AgentNativeWebMcpRegistration {
  const fetchImpl =
    options?.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  return createAgentNativeWebMcpRegistration({
    document: options?.document,
    maxToolCount: 1_000,
    maxDescriptionChars: 10_000,
    commands: {
      refreshData: ({ payload }) => {
        const view = options?.document?.defaultView ?? window;
        view.dispatchEvent(
          new CustomEvent("agentNative:refresh-data", { detail: payload }),
        );
        return { dispatched: true };
      },
    },
    actions: async () => {
      const response = await fetchImpl(
        agentNativePath("/_agent-native/webmcp/manifest"),
        {
          credentials: "same-origin",
          priority: "low",
          headers: {
            Accept: "application/json",
            "X-Agent-Native-Browser-Tab": getBrowserTabId(),
          },
        },
      );
      if (!response.ok) {
        throw new Error(`Unable to load WebMCP actions (${response.status})`);
      }
      const manifest =
        (await response.json()) as AgentNativeServerActionManifest[];
      if (!Array.isArray(manifest)) {
        throw new Error("WebMCP action manifest must be an array");
      }
      const excludedActionNames = new Set(options?.excludeActionNames ?? []);
      return manifest
        .filter((action) => !excludedActionNames.has(action.name))
        .map((action) => ({
          name: action.name,
          title: agentNativeToolTitle(action.name, action.title),
          description: action.description,
          ...(action.inputSchema ? { schema: action.inputSchema } : {}),
          ...(action.readOnly ? { readOnly: true } : {}),
          run: async (args, runtime) => {
            const result = await fetchImpl(
              agentNativePath(
                `/_agent-native/webmcp/actions/${encodeURIComponent(action.name)}`,
              ),
              {
                method: "POST",
                credentials: "same-origin",
                headers: {
                  Accept: "application/json",
                  "Content-Type": "application/json",
                  "X-Agent-Native-Browser-Tab": getBrowserTabId(),
                },
                body: JSON.stringify(args),
                ...(runtime.signal ? { signal: runtime.signal } : {}),
              },
            );
            const body = await result.json();
            if (!result.ok) {
              throw new Error(
                isRecord(body) && typeof body.error === "string"
                  ? body.error
                  : `WebMCP action failed (${result.status})`,
              );
            }
            if (!action.readOnly) await runtime.refresh();
            return body;
          },
        }));
    },
  });
}

function resolveActions(
  actions: AgentNativeClientActions,
): Promise<AgentNativeClientAction[]> {
  return Promise.resolve(
    typeof actions === "function" ? actions() : actions,
  ).then((value) => {
    if (!Array.isArray(value)) {
      throw new Error("WebMCP actions must be an array");
    }
    return value;
  });
}

function createSession(
  session: AgentNativeWebMcpRegistrationOptions["session"],
): AgentNativeHostSession {
  const base =
    typeof session === "string"
      ? { id: session }
      : session && typeof session === "object"
        ? session
        : {};
  const url =
    base.url ||
    (typeof window !== "undefined" ? window.location.href : undefined);
  return {
    id:
      base.id ||
      `webmcp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    connectedAt: base.connectedAt ?? new Date().toISOString(),
    ...base,
    url: url ? scrubUrl(url) : undefined,
  };
}

function sensitiveAction(action: AgentNativeClientAction): boolean {
  return (
    action.destructive === true ||
    action.requiresApproval === true ||
    typeof action.requiresApproval === "object" ||
    Boolean(action.approval)
  );
}

function actionManifest(
  action: AgentNativeClientAction,
): AgentNativeWebMcpActionManifest {
  const manifest = {
    ...action,
    title: agentNativeToolTitle(action.name, action.title),
  };
  delete (manifest as Partial<AgentNativeClientAction>).run;
  return manifest;
}

function actionInputSchema(
  action: AgentNativeClientAction,
): Record<string, unknown> {
  return action.schema ?? action.parameters ?? EMPTY_INPUT_SCHEMA;
}

function actionRuntime(
  options: AgentNativeWebMcpRegistrationOptions,
  context: AgentNativeHostContext,
  session: AgentNativeHostSession,
  signal?: AbortSignal,
): AgentNativeClientActionRuntime {
  const origin = options.origin ?? "agent-native-webmcp";
  const runCommand = async (command: string, payload?: unknown) => {
    const handler =
      options.commands?.[command] ??
      options.commands?.[
        command.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
      ];
    if (!handler) throw new Error(`Host command "${command}" is not available`);
    return handler(
      { command, payload, origin },
      undefined as unknown as MessageEvent,
    );
  };
  return {
    ...(signal ? { signal } : {}),
    origin,
    context,
    session,
    event: undefined as unknown as MessageEvent,
    refresh: (payload?: unknown) => runCommand("refreshData", payload),
    command: runCommand,
  };
}

function validateBoundedJson(
  value: unknown,
  label: string,
  maxChars: number,
): void {
  jsonLength(value, label, maxChars);
}

function serializeWebMcpResult(
  value: unknown,
  label: string,
  maxChars: number,
): string {
  if (typeof value === "string") {
    if (value.length > maxChars) {
      throw new Error(`${label} exceeds the ${maxChars}-character limit`);
    }
    return value;
  }
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new Error(`${label} must be JSON-serializable`);
  }
  if (serialized === undefined) {
    throw new Error(`${label} must be JSON-serializable`);
  }
  if (serialized.length > maxChars) {
    throw new Error(`${label} exceeds the ${maxChars}-character limit`);
  }
  return serialized;
}

export function createAgentNativeWebMcpRegistration(
  options: AgentNativeWebMcpRegistrationOptions,
): AgentNativeWebMcpRegistration {
  if (!options.document) initializeAgentNativeWebMcp();
  const modelContext = getModelContext(options.document);
  let controller: AbortController | undefined;
  let registered = 0;
  let started = false;
  let generation = 0;
  let startPromise: Promise<void> | undefined;
  const registrationId = Symbol("webmcp-registration");

  async function runStart(): Promise<void> {
    if (started || options.enabled === false || !modelContext) return;
    const startGeneration = ++generation;
    registered = 0;
    started = true;
    let total = 0;
    const runController =
      typeof AbortController === "undefined"
        ? undefined
        : new AbortController();
    controller = runController;
    const isActive = () =>
      generation === startGeneration &&
      !(runController?.signal.aborted ?? false);
    try {
      const actions = await resolveActions(options.actions);
      if (!isActive()) return;
      const maxToolCount = options.maxToolCount ?? DEFAULT_TOOL_COUNT;
      if (actions.length > maxToolCount) {
        throw new Error(
          `WebMCP returned more than the ${maxToolCount}-tool limit`,
        );
      }
      const manifests = actions.map((action) => {
        if (!action.name || !action.description) {
          throw new Error("WebMCP actions require a name and description");
        }
        return actionManifest(action);
      });
      jsonLength(
        manifests,
        "WebMCP tool manifest",
        options.maxManifestChars ?? DEFAULT_MANIFEST_CHARS,
      );
      total = actions.length;
      installPageHelper(options.document, true);
      publishRegistrationStatus(options.document, registrationId, {
        state: "registering",
        registered: 0,
        total,
      });
      const session = createSession(options.session);
      const registerAction = async (action: AgentNativeClientAction) => {
        if (!isActive()) return;
        if (!action?.name || !action.description) {
          throw new Error("WebMCP actions require a name and description");
        }
        const requiresApproval = sensitiveAction(action);
        if (
          requiresApproval &&
          !options.approve &&
          !options.commands?.requestApproval &&
          !options.commands?.["request-approval"]
        ) {
          throw new Error(
            `WebMCP action "${action.name}" requires an approval handler`,
          );
        }
        const inputSchema = actionInputSchema(action);
        validateBoundedJson(
          inputSchema,
          `WebMCP action "${action.name}" input schema`,
          options.maxSchemaChars ?? DEFAULT_SCHEMA_CHARS,
        );
        if (!TOOL_NAME_RE.test(action.name)) {
          throw new Error(`WebMCP action "${action.name}" has an invalid name`);
        }
        if (
          action.description.length >
          (options.maxDescriptionChars ?? DEFAULT_DESCRIPTION_CHARS)
        ) {
          throw new Error(
            `WebMCP action "${action.name}" has a long description`,
          );
        }
        await modelContext.registerTool(
          {
            name: action.name,
            title: agentNativeToolTitle(action.name, action.title),
            description: action.description,
            inputSchema,
            annotations: {
              readOnlyHint: action.readOnly === true,
              ...(typeof action.untrustedContentHint === "boolean"
                ? { untrustedContentHint: action.untrustedContentHint }
                : {}),
            },
            execute: async (input, executionOptions) => {
              if (!isActive()) {
                throw new Error(
                  `WebMCP action "${action.name}" was unregistered`,
                );
              }
              if (executionOptions?.signal?.aborted) {
                throw new Error(`WebMCP action "${action.name}" was aborted`);
              }
              validateBoundedJson(
                input,
                `WebMCP action "${action.name}" input`,
                options.maxInputChars ?? DEFAULT_INPUT_CHARS,
              );
              const context = options.getContext
                ? await options.getContext()
                : {};
              if (!isActive()) {
                throw new Error(
                  `WebMCP action "${action.name}" was unregistered`,
                );
              }
              const request = {
                action,
                args: input,
                context,
                session,
              } satisfies AgentNativeWebMcpApprovalRequest;
              if (requiresApproval) {
                const approved = options.approve
                  ? await options.approve(request, executionOptions?.signal)
                  : await (
                      options.commands?.requestApproval ??
                      options.commands?.["request-approval"]
                    )?.(
                      {
                        command: "requestApproval",
                        payload: {
                          action: actionManifest(action),
                          args: input,
                          context,
                          session,
                          approval:
                            typeof action.requiresApproval === "object"
                              ? action.requiresApproval
                              : action.approval,
                        },
                        origin: options.origin ?? "agent-native-webmcp",
                      },
                      undefined as unknown as MessageEvent,
                    );
                if (
                  approved !== true &&
                  !(
                    isRecord(approved) &&
                    (approved.approved === true || approved.ok === true)
                  )
                ) {
                  throw new Error(
                    `WebMCP action "${action.name}" was not approved`,
                  );
                }
                if (executionOptions?.signal?.aborted) {
                  throw new Error(`WebMCP action "${action.name}" was aborted`);
                }
              }
              if (!isActive()) {
                throw new Error(
                  `WebMCP action "${action.name}" was unregistered`,
                );
              }
              const result = await action.run(
                input,
                actionRuntime(
                  options,
                  context,
                  session,
                  executionOptions?.signal,
                ),
              );
              if (!isActive()) {
                throw new Error(
                  `WebMCP action "${action.name}" was unregistered`,
                );
              }
              if (executionOptions?.signal?.aborted) {
                throw new Error(`WebMCP action "${action.name}" was aborted`);
              }
              return serializeWebMcpResult(
                result,
                `WebMCP action "${action.name}" result`,
                options.maxResultChars ?? DEFAULT_RESULT_CHARS,
              );
            },
          },
          {
            ...(options.exposedTo ? { exposedTo: options.exposedTo } : {}),
            ...(runController ? { signal: runController.signal } : {}),
          },
        );
        if (!isActive()) return;
        registered += 1;
        publishRegistrationStatus(options.document, registrationId, {
          state: "registering",
          registered,
          total,
        });
      };
      await Promise.all(actions.map(registerAction));
      if (!isActive()) return;
      publishRegistrationStatus(options.document, registrationId, {
        state: "ready",
        registered,
        total,
      });
    } catch (error) {
      if (!isActive()) return;
      runController?.abort();
      started = false;
      controller = undefined;
      publishRegistrationStatus(options.document, registrationId, {
        state: "failed",
        registered,
        total,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  function start(): Promise<void> {
    if (startPromise) return startPromise;
    const promise = runStart();
    const settled = promise.finally(() => {
      if (startPromise === settled) startPromise = undefined;
    });
    startPromise = settled;
    return settled;
  }

  return {
    get supported() {
      return Boolean(modelContext);
    },
    get registered() {
      return registered;
    },
    start,
    stop() {
      generation += 1;
      controller?.abort();
      controller = undefined;
      registered = 0;
      started = false;
      startPromise = undefined;
      publishRegistrationStatus(options.document, registrationId, undefined);
    },
  };
}
