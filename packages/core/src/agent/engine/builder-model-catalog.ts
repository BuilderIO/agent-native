import { getBuilderGatewayBaseUrl } from "../../server/credential-provider.js";
import { BUILDER_MODEL_CONFIG } from "../model-config.js";

interface BundledBuilderModelCatalog {
  source: "bundled";
  models: readonly string[];
  reason: string;
}

export type BuilderModelCatalog =
  | { source: "gateway"; models: readonly string[]; fetchedAt: number }
  | BundledBuilderModelCatalog;

const REFRESH_AFTER_MS = 10 * 60_000;
const RETRY_AFTER_MS = 60_000;
const FETCH_TIMEOUT_MS = 5_000;
const MAX_MODEL_ID_LENGTH = 200;

const BUNDLED: BundledBuilderModelCatalog = {
  source: "bundled",
  models: BUILDER_MODEL_CONFIG.supportedModels,
  reason: "the gateway's model list has not been fetched yet",
};

let current: BuilderModelCatalog = BUNDLED;
let nextRefreshAt = 0;
let inflight: Promise<BuilderModelCatalog> | undefined;

export function parseBuilderGatewayModels(body: unknown): string[] {
  const models =
    typeof body === "object" && body !== null
      ? (body as { models?: unknown }).models
      : undefined;
  if (!Array.isArray(models) || models.length === 0) {
    throw new Error("the gateway's discover response lists no models");
  }
  const ids: string[] = [];
  for (const model of models) {
    const id =
      typeof model === "object" && model !== null
        ? (model as { publicId?: unknown }).publicId
        : undefined;
    if (
      typeof id !== "string" ||
      !id ||
      id.length > MAX_MODEL_ID_LENGTH ||
      /[\s\p{Cc}]/u.test(id)
    ) {
      throw new Error(
        "the gateway's discover response has an invalid model id",
      );
    }
    if (ids.includes(id)) {
      throw new Error(`the gateway's discover response lists ${id} twice`);
    }
    ids.push(id);
  }
  return ids;
}

async function fetchBuilderGatewayModels(): Promise<string[]> {
  const base = getBuilderGatewayBaseUrl().replace(/\/+$/, "");
  const response = await fetch(`${base}/discover`, {
    method: "GET",
    headers: { accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`the gateway's discover answered HTTP ${response.status}`);
  }
  return parseBuilderGatewayModels(await response.json());
}

/** The Builder model list as last read; the bundled list until a fetch lands. */
export function getBuilderModelCatalog(): BuilderModelCatalog {
  return current;
}

export function currentBuilderSupportedModels(): readonly string[] {
  return current.models;
}

/**
 * Read the gateway's model list when the cached one is older than ten
 * minutes. A failed read keeps the last gateway list, or the bundled list
 * before any read landed, and is retried after a minute.
 */
export function refreshBuilderModelCatalog(
  now: number = Date.now(),
): Promise<BuilderModelCatalog> {
  if (now < nextRefreshAt) return Promise.resolve(current);
  inflight ??= fetchBuilderGatewayModels()
    .then(
      (models) => {
        current = { source: "gateway", models, fetchedAt: Date.now() };
        nextRefreshAt = Date.now() + REFRESH_AFTER_MS;
        return current;
      },
      (error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        console.warn(
          `[builder-models] Could not read the gateway's model list (${reason}); using the ${current.source === "gateway" ? "last gateway" : "bundled"} list.`,
        );
        if (current.source === "bundled") {
          current = { ...BUNDLED, reason };
        }
        nextRefreshAt = Date.now() + RETRY_AFTER_MS;
        return current;
      },
    )
    .finally(() => {
      inflight = undefined;
    });
  return inflight;
}

export function resetBuilderModelCatalogForTests(): void {
  current = BUNDLED;
  nextRefreshAt = 0;
  inflight = undefined;
}
