import { getAppConfig } from "../app-config/index.js";
import { BUILDER_RETIRED_MODEL_ALIASES } from "./model-version.js";
import { BUILDER_MODEL_CONFIG } from "./model-config.js";

const DEFAULT_BUILDER_GATEWAY_BASE_URL =
  "https://api.builder.io/agent-native/gateway/v1";

/** One model advertised by the Builder LLM gateway's `/discover` endpoint. */
export interface BuilderGatewayDiscoveredModel {
  publicId: string;
  label?: string;
  provider?: string;
  notes?: string;
}

export type BuilderGatewayModelsUnavailableReason =
  | "unreachable"
  | "gateway-error"
  | "invalid-response";

export type BuilderGatewayModelsResult =
  | {
      state: "available";
      fetchedAt: number;
      models: readonly BuilderGatewayDiscoveredModel[];
      modelIds: readonly string[];
      displayNames: Readonly<Record<string, string>>;
    }
  | {
      state: "unavailable";
      reason: BuilderGatewayModelsUnavailableReason;
      status?: number;
    };

export interface ReadBuilderGatewayModelsOptions {
  fetchImpl?: typeof fetch;
  now?: () => number;
  baseUrl?: string;
}

const AVAILABLE_TTL_MS = 60 * 60 * 1000;
const UNAVAILABLE_TTL_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_MODEL_ID_LENGTH = 128;

interface CacheEntry {
  expiresAt: number;
  result: Promise<BuilderGatewayModelsResult>;
}

const cache = new Map<string, CacheEntry>();
const lastKnownAvailable = new Map<
  string,
  Extract<BuilderGatewayModelsResult, { state: "available" }>
>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

export function getBuilderGatewayBaseUrl(): string {
  return (
    getAppConfig().agent.builderGatewayBaseUrl ||
    DEFAULT_BUILDER_GATEWAY_BASE_URL
  );
}

function resolveGatewayBaseUrl(explicit?: string): string {
  return normalizeBaseUrl(explicit?.trim() || getBuilderGatewayBaseUrl());
}

function isTestRuntime(): boolean {
  return process.env.NODE_ENV === "test";
}

function isValidModelId(id: string): boolean {
  return (
    id.length > 0 && id.length <= MAX_MODEL_ID_LENGTH && !/[\s\p{Cc}]/u.test(id)
  );
}

/** Parse `GET /discover`'s JSON payload; exported for specs. */
export function parseBuilderGatewayDiscoverResponse(
  body: unknown,
): BuilderGatewayDiscoveredModel[] | null {
  if (!isRecord(body) || !Array.isArray(body["models"])) return null;
  const seen = new Set<string>();
  const models: BuilderGatewayDiscoveredModel[] = [];
  for (const entry of body["models"]) {
    if (!isRecord(entry) || typeof entry["publicId"] !== "string") continue;
    const publicId = entry["publicId"].trim();
    if (
      !isValidModelId(publicId) ||
      Object.hasOwn(BUILDER_RETIRED_MODEL_ALIASES, publicId) ||
      seen.has(publicId)
    ) {
      continue;
    }
    seen.add(publicId);
    const label =
      typeof entry["label"] === "string" && entry["label"].trim()
        ? entry["label"].trim()
        : undefined;
    const provider =
      typeof entry["provider"] === "string" && entry["provider"].trim()
        ? entry["provider"].trim()
        : undefined;
    const notes =
      typeof entry["notes"] === "string" && entry["notes"].trim()
        ? entry["notes"].trim()
        : undefined;
    models.push({
      publicId,
      ...(label ? { label } : {}),
      ...(provider ? { provider } : {}),
      ...(notes ? { notes } : {}),
    });
  }
  return models.length > 0 ? models : null;
}

async function fetchBuilderGatewayModels(
  baseUrl: string,
  fetchImpl: typeof fetch,
  now: () => number,
): Promise<BuilderGatewayModelsResult> {
  const url = `${baseUrl}/discover`;
  let response: Response;
  try {
    response = await fetchImpl(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return { state: "unavailable", reason: "unreachable" };
  }
  if (!response.ok) {
    return {
      state: "unavailable",
      reason: "gateway-error",
      status: response.status,
    };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { state: "unavailable", reason: "invalid-response" };
  }
  const models = parseBuilderGatewayDiscoverResponse(body);
  if (!models) {
    return { state: "unavailable", reason: "invalid-response" };
  }
  const modelIds = models.map((model) => model.publicId);
  const displayNames: Record<string, string> = {};
  for (const model of models) {
    if (model.label) displayNames[model.publicId] = model.label;
  }
  return {
    state: "available",
    fetchedAt: now(),
    models,
    modelIds,
    displayNames,
  };
}

/**
 * Read the Builder LLM gateway's live model catalog from `GET /discover`.
 *
 * Results are cached in memory per gateway base URL (1 hour on success,
 * 1 minute on failure). Never runs at module load.
 */
export async function readBuilderGatewayModels(
  options: ReadBuilderGatewayModelsOptions = {},
): Promise<BuilderGatewayModelsResult> {
  const baseUrl = resolveGatewayBaseUrl(options.baseUrl);
  if (
    isTestRuntime() &&
    !options.fetchImpl &&
    !options.baseUrl &&
    baseUrl === DEFAULT_BUILDER_GATEWAY_BASE_URL
  ) {
    return { state: "unavailable", reason: "unreachable" };
  }
  const now = options.now ?? Date.now;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const currentTime = now();
  const existing = cache.get(baseUrl);
  if (existing && existing.expiresAt > currentTime) {
    return existing.result;
  }
  const pending = fetchBuilderGatewayModels(baseUrl, fetchImpl, now).then(
    (result) => {
      if (result.state === "available") {
        lastKnownAvailable.set(baseUrl, result);
      }
      const current = cache.get(baseUrl);
      if (current?.result === pending) {
        current.expiresAt =
          now() +
          (result.state === "available"
            ? AVAILABLE_TTL_MS
            : UNAVAILABLE_TTL_MS);
      }
      return result;
    },
  );
  cache.set(baseUrl, {
    expiresAt: currentTime + UNAVAILABLE_TTL_MS,
    result: pending,
  });
  return pending;
}

/**
 * Synchronously return the last live-discovered Builder gateway model list, or
 * the bundled fallback list when discovery has not yet succeeded in this process.
 */
export function getCachedBuilderSupportedModels(
  baseUrl?: string,
): readonly string[] {
  const key = resolveGatewayBaseUrl(baseUrl);
  return (
    lastKnownAvailable.get(key)?.modelIds ??
    BUILDER_MODEL_CONFIG.supportedModels
  );
}

/**
 * Resolve the Builder gateway's supported model IDs, falling back to the
 * bundled `BUILDER_MODEL_CONFIG.supportedModels` when the gateway is
 * unreachable.
 */
export async function resolveBuilderSupportedModels(
  options: ReadBuilderGatewayModelsOptions = {},
): Promise<readonly string[]> {
  const result = await readBuilderGatewayModels(options);
  return result.state === "available"
    ? result.modelIds
    : getCachedBuilderSupportedModels(options.baseUrl);
}

/**
 * Warm the live Builder gateway catalog only when `model` is not already in the
 * cached/bundled list, so cold runtimes recognize newly launched gateway models
 * without adding latency for known ones.
 */
export async function ensureBuilderModelKnown(
  model: string | null | undefined,
  options: ReadBuilderGatewayModelsOptions = {},
): Promise<readonly string[]> {
  const cached = getCachedBuilderSupportedModels(options.baseUrl);
  const candidate = typeof model === "string" ? model.trim() : "";
  if (!candidate || candidate === "auto" || cached.includes(candidate)) {
    return cached;
  }
  return resolveBuilderSupportedModels(options);
}

export class BuilderModelNotSelectableError extends Error {
  readonly statusCode: 400 | 503;
  constructor(models: readonly string[], served: readonly string[] | null) {
    super(
      served
        ? `Builder.io doesn't offer ${models.join(", ")}. Choose one of: ${served.join(", ")}.`
        : `Builder.io's model list can't be read right now, so ${models.join(", ")} can't be checked. Try again in a minute.`,
    );
    this.name = "BuilderModelNotSelectableError";
    this.statusCode = served ? 400 : 503;
  }
}

/**
 * For writes that persist a Builder model: throws 400 when the gateway's list
 * lacks one of `models`, and 503 when that list can't be read, rather than
 * judging a gateway-only id against the bundled list.
 */
export async function assertBuilderModelsSelectable(
  models: readonly string[],
  options: ReadBuilderGatewayModelsOptions = {},
): Promise<void> {
  const cached = getCachedBuilderSupportedModels(options.baseUrl);
  const unchecked = models.filter(
    (model) => model !== "auto" && !cached.includes(model),
  );
  if (unchecked.length === 0) return;
  const result = await readBuilderGatewayModels(options);
  if (result.state !== "available") {
    throw new BuilderModelNotSelectableError(unchecked, null);
  }
  const unknown = unchecked.filter((model) => !result.modelIds.includes(model));
  if (unknown.length > 0) {
    throw new BuilderModelNotSelectableError(unknown, result.modelIds);
  }
}

/** Clear cached gateway discovery results. Tests only. */
export function __resetBuilderGatewayModelsCache(): void {
  cache.clear();
  lastKnownAvailable.clear();
}
