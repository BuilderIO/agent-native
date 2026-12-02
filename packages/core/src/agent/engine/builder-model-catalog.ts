import { captureError } from "../../server/capture-error.js";
import { getBuilderGatewayBaseUrl } from "../../server/credential-provider.js";
import { BUILDER_MODEL_CONFIG } from "../model-config.js";

export type BuilderModelCatalogState =
  | {
      source: "gateway";
      models: readonly string[];
      fetchedAt: number;
      staleReason?: string;
    }
  | { source: "unread"; models: readonly string[] }
  | {
      source: "unavailable";
      models: readonly string[];
      reason: string;
      failedAt: number;
    };

export interface BuilderModelCatalog {
  readonly state: BuilderModelCatalogState;
  refresh(): Promise<BuilderModelCatalogState>;
}

export interface BuilderModelCatalogOptions {
  fetch: typeof fetch;
  now: () => number;
  baseUrl: () => string;
  report: (error: Error) => void;
}

const REFRESH_AFTER_MS = 10 * 60_000;
const RETRY_AFTER_MS = 60_000;
const FETCH_TIMEOUT_MS = 5_000;
const MAX_MODEL_ID_LENGTH = 200;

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

/**
 * The gateway's model list. The first read is awaited; once a list is in
 * hand, later reads run in the background and callers get the cached list.
 * A failed first read is retried at most once a minute, so an outage does
 * not hold every request for the fetch timeout.
 */
export function createBuilderModelCatalog(
  options: BuilderModelCatalogOptions,
): BuilderModelCatalog {
  let state: BuilderModelCatalogState = {
    source: "unread",
    models: BUILDER_MODEL_CONFIG.supportedModels,
  };
  let nextReadAt = 0;
  let inflight: Promise<BuilderModelCatalogState> | undefined;

  async function readGateway(): Promise<string[]> {
    const base = options.baseUrl().replace(/\/+$/, "");
    const response = await options.fetch(`${base}/discover`, {
      method: "GET",
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(
        `the gateway's discover answered HTTP ${response.status}`,
      );
    }
    return parseBuilderGatewayModels(await response.json());
  }

  function read(): Promise<BuilderModelCatalogState> {
    inflight ??= readGateway()
      .then(
        (models) => {
          state = { source: "gateway", models, fetchedAt: options.now() };
          nextReadAt = options.now() + REFRESH_AFTER_MS;
          return state;
        },
        (error: unknown) => {
          const failure =
            error instanceof Error ? error : new Error(String(error));
          options.report(failure);
          state =
            state.source === "gateway"
              ? { ...state, staleReason: failure.message }
              : {
                  source: "unavailable",
                  models: BUILDER_MODEL_CONFIG.supportedModels,
                  reason: failure.message,
                  failedAt: options.now(),
                };
          nextReadAt = options.now() + RETRY_AFTER_MS;
          return state;
        },
      )
      .finally(() => {
        inflight = undefined;
      });
    return inflight;
  }

  return {
    get state() {
      return state;
    },
    refresh() {
      const due = options.now() >= nextReadAt;
      if (state.source === "gateway") {
        if (due) void read();
        return Promise.resolve(state);
      }
      if (state.source === "unavailable" && !due) {
        return Promise.resolve(state);
      }
      return read();
    },
  };
}

export const builderModelCatalog = createBuilderModelCatalog({
  fetch: (input, init) => fetch(input, init),
  now: () => Date.now(),
  baseUrl: () => getBuilderGatewayBaseUrl(),
  report: (error) => {
    console.warn(
      `[builder-models] Could not read the gateway's model list: ${error.message}`,
    );
    try {
      captureError(error, { tags: { area: "builder-model-catalog" } });
    } catch (captureFailure) {
      console.error(
        "[builder-models] Could not report the failure",
        captureFailure,
      );
    }
  },
});

export function getBuilderModelCatalog(): BuilderModelCatalogState {
  return builderModelCatalog.state;
}

export function currentBuilderSupportedModels(): readonly string[] {
  return builderModelCatalog.state.models;
}

/** False until the gateway has answered: the list is then only the bundled one. */
export function builderModelListVerified(): boolean {
  return builderModelCatalog.state.source === "gateway";
}

export function refreshBuilderModelCatalog(): Promise<BuilderModelCatalogState> {
  return builderModelCatalog.refresh();
}
