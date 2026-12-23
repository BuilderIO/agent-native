import { createHash } from "node:crypto";

import { withoutWriteObservation } from "../action-frame.js";
import { readBoundedResponseBytes } from "../ingestion/index.js";
import type {
  ProviderBudgetPolicy,
  ProviderConnectionScope,
} from "../provider-api/provider-budget.js";
import {
  getBuilderEmbeddingsBaseUrl,
  prefetchSecrets,
  resolveBuilderGatewayAuth,
  type BuilderGatewayAuth,
} from "../server/credential-provider.js";
import {
  GEMINI_API_KEY,
  resolveSecretWithAliasesDetailed,
  secretKeyNames,
} from "../server/secret-key-aliases.js";
import {
  SERVICE_PROVIDERS_SETTING_KEY,
  SERVICE_PROVIDER_OPTIONS,
  readServiceProviderChoice,
  type ServiceProviderId,
} from "../server/service-providers.js";

export type EmbeddingInputPurpose = "query" | "document";
export interface EmbeddingImageInput {
  mimeType: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
  base64: string;
}
export interface MultimodalEmbeddingInput {
  text?: string;
  images?: EmbeddingImageInput[];
}
export interface EmbeddingFamily {
  id: string;
  provider: "gemini" | "cohere" | "voyage" | (string & {});
  model: string;
  version: string;
  dimensions: number;
  supportedImageMimeTypes?: readonly EmbeddingImageInput["mimeType"][];
  /**
   * The cosine similarity below which a query and a passage are unrelated
   * for this model, so search drops the match. Each model scores on its own
   * scale; leave it unset until an eval has measured it.
   */
  minSimilarity?: number;
  /**
   * How many inputs the provider takes in one request, when `embed` sends a
   * call's inputs in several. A request it refuses part way loses the ones
   * before it, so callers that keep progress send at most this many a call.
   */
  inputsPerRequest?: number;
  /**
   * How many `document` calls these credentials may make, shared by every
   * server, and the account the provider counts them against. Indexing waits
   * when it's spent, so searches keep the rest of the provider's rate limit,
   * and a search the provider refuses for its rate limit holds indexing back
   * for a while. Each `embed` call counts as one. Unset, indexing is paced
   * only by the provider's refusals.
   */
  documentBudget?: {
    scope: ProviderConnectionScope;
    policy: ProviderBudgetPolicy;
  };
  embed(
    inputs: readonly MultimodalEmbeddingInput[],
    purpose: EmbeddingInputPurpose,
    options?: { signal?: AbortSignal },
  ): Promise<number[][]>;
}

/** What every built-in embedding family stores, unless told otherwise. */
export const DEFAULT_EMBEDDING_DIMENSIONS = 1024;
/**
 * voyage-multimodal-3.5's floor, which Builder's model also serves. On the
 * question-search eval corpus every judged page scored 0.326 or more, and no
 * off-topic question scored above 0.250.
 */
const VOYAGE_MULTIMODAL_MIN_SIMILARITY = 0.3;
const OPENAI_TEXT_SMALL_MIN_SIMILARITY = 0.22;
const BUILDER_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

interface BuilderEmbeddingModel {
  model: string;
  version: string;
  minSimilarity: number;
  supportedImageMimeTypes?: readonly EmbeddingImageInput["mimeType"][];
  budgetProviderId: string;
  documentBudget: ProviderBudgetPolicy;
}

const BUILDER_MULTIMODAL_MODEL: BuilderEmbeddingModel = {
  model: "builder-multimodal-embedding",
  version: "3.5",
  minSimilarity: VOYAGE_MULTIMODAL_MIN_SIMILARITY,
  supportedImageMimeTypes: BUILDER_IMAGE_MIME_TYPES,
  budgetProviderId: "builder-embeddings",
  documentBudget: { capacity: 2, windowMs: 60_000 },
};

const BUILDER_TEXT_MODEL: BuilderEmbeddingModel = {
  model: "builder-text-embedding",
  version: "3-small",
  minSimilarity: OPENAI_TEXT_SMALL_MIN_SIMILARITY,
  budgetProviderId: "builder-text-embeddings",
  documentBudget: { capacity: 20, windowMs: 60_000 },
};
const BUILDER_EMBEDDING_BATCH_LIMIT = 32;
const BUILDER_EMBEDDING_INPUT_TEXT_LIMIT = 32_000;
const BUILDER_EMBEDDING_INPUT_IMAGE_LIMIT = 6;
const BUILDER_EMBEDDING_IMAGE_BASE64_LIMIT = 14_000_000;
const BUILDER_EMBEDDING_REQUEST_TEXT_LIMIT = 256_000;
const BUILDER_EMBEDDING_REQUEST_BASE64_LIMIT = 24_000_000;
function dataUrl(image: EmbeddingImageInput) {
  return `data:${image.mimeType};base64,${image.base64}`;
}
function normalizedInput(input: MultimodalEmbeddingInput) {
  const text = input.text?.trim();
  const images = input.images ?? [];
  if (!text && !images.length)
    throw new Error("Embedding input needs text, an image, or both.");
  return { text, images };
}
function builderEmbeddingBatches(inputs: readonly MultimodalEmbeddingInput[]) {
  const batches: ReturnType<typeof normalizedInput>[][] = [];
  let batch: ReturnType<typeof normalizedInput>[] = [];
  let batchTextLength = 0;
  let batchImageBase64Length = 0;

  for (const raw of inputs) {
    const input = normalizedInput(raw);
    const textLength = input.text?.length ?? 0;
    const imageBase64Length = input.images.reduce(
      (total, image) => total + image.base64.length,
      0,
    );

    if (textLength > BUILDER_EMBEDDING_INPUT_TEXT_LIMIT) {
      throw new Error(
        "Builder embedding text input exceeds 32,000 characters.",
      );
    }
    if (input.images.length > BUILDER_EMBEDDING_INPUT_IMAGE_LIMIT) {
      throw new Error("Builder embedding input exceeds 6 images.");
    }
    if (
      input.images.some(
        ({ base64 }) =>
          !base64.length ||
          base64.length > BUILDER_EMBEDDING_IMAGE_BASE64_LIMIT,
      )
    ) {
      throw new Error(
        "Builder embedding image data must be 1 to 14,000,000 characters.",
      );
    }
    if (imageBase64Length > BUILDER_EMBEDDING_REQUEST_BASE64_LIMIT) {
      throw new Error(
        "Builder embedding input exceeds the request size limit.",
      );
    }

    if (
      batch.length === BUILDER_EMBEDDING_BATCH_LIMIT ||
      batchTextLength + textLength > BUILDER_EMBEDDING_REQUEST_TEXT_LIMIT ||
      batchImageBase64Length + imageBase64Length >
        BUILDER_EMBEDDING_REQUEST_BASE64_LIMIT
    ) {
      batches.push(batch);
      batch = [];
      batchTextLength = 0;
      batchImageBase64Length = 0;
    }

    batch.push(input);
    batchTextLength += textLength;
    batchImageBase64Length += imageBase64Length;
  }

  if (batch.length) batches.push(batch);
  return batches;
}

/**
 * An embedding provider's answer that wasn't 2xx. Status 429 means the
 * caller is rate limited, so any input would fail until the wait is over.
 */
export class EmbeddingProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** How long the provider's Retry-After asked callers to wait. */
    readonly retryAfterMs?: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "EmbeddingProviderError";
  }
}

/** A Retry-After header, in seconds or as a date, as milliseconds. */
function retryAfterMs(header: string | null): number | undefined {
  if (!header?.trim()) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const at = Date.parse(header);
  return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
}

async function providerErrorCode(
  response: Response,
): Promise<string | undefined> {
  let body: unknown;
  try {
    const bytes = await readBoundedResponseBytes(response, 16_000);
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    if (response.body && !response.body.locked)
      void response.body.cancel().catch(() => undefined);
    // coercion-ok: an unreadable reply only loses its code; the status still throws
    return undefined;
  }
  const nested =
    body && typeof body === "object"
      ? (body as { error?: unknown }).error
      : undefined;
  const source = nested && typeof nested === "object" ? nested : body;
  if (!source || typeof source !== "object") return undefined;
  const { code, type } = source as { code?: unknown; type?: unknown };
  return [code, type].find(
    (value): value is string =>
      typeof value === "string" && /^[\w.-]{1,80}$/.test(value),
  );
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  providerModel: string,
  options?: { signal?: AbortSignal },
): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  const signal = options?.signal
    ? AbortSignal.any([options.signal, controller.signal])
    : controller.signal;
  try {
    signal.throwIfAborted();
    // Computing a vector saves nothing: the call may fail after it and retry.
    const response = await withoutWriteObservation(() =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal,
      }),
    );
    if (!response.ok) {
      throw new EmbeddingProviderError(
        `Embedding provider ${providerModel} failed with status ${response.status}.`,
        response.status,
        retryAfterMs(response.headers.get("retry-after")),
        await providerErrorCode(response),
      );
    }
    const bytes = await readBoundedResponseBytes(response, 1_000_000);
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<
      string,
      unknown
    >;
  } catch (error) {
    if (error instanceof EmbeddingProviderError) throw error;
    if (options?.signal?.aborted) throw options.signal.reason ?? error;
    if (controller.signal.aborted)
      throw new Error(`Embedding provider ${providerModel} timed out.`);
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
function numberVectors(value: unknown): number[][] {
  if (!Array.isArray(value))
    throw new Error("Embedding response was malformed.");
  return value.map((vector) => {
    if (
      !Array.isArray(vector) ||
      vector.some((entry) => !Number.isFinite(entry))
    )
      throw new Error("Embedding response contained an invalid vector.");
    return vector.map(Number);
  });
}

export function createGeminiEmbeddingFamily(
  apiKey: string,
  dimensions = DEFAULT_EMBEDDING_DIMENSIONS,
): EmbeddingFamily {
  const model = "gemini-embedding-2";
  return {
    id: `gemini:${model}:${dimensions}`,
    provider: "gemini",
    model,
    version: "stable-2026-04",
    dimensions,
    supportedImageMimeTypes: ["image/png", "image/jpeg"],
    // embedContent takes one input a request.
    inputsPerRequest: 1,
    async embed(inputs, purpose, options) {
      const vectors: number[][] = [];
      for (const raw of inputs) {
        options?.signal?.throwIfAborted();
        const input = normalizedInput(raw);
        const instruction =
          purpose === "query"
            ? "task: search result | query:"
            : "title: none | text:";
        const result = await postJson(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`,
          { "x-goog-api-key": apiKey },
          {
            content: {
              parts: [
                { text: `${instruction} ${input.text ?? ""}`.trim() },
                ...input.images.map((image) => ({
                  inlineData: { mimeType: image.mimeType, data: image.base64 },
                })),
              ],
            },
            output_dimensionality: dimensions,
          },
          `gemini/${model}`,
          options,
        );
        vectors.push(
          ...numberVectors([
            (result.embedding as { values?: unknown } | undefined)?.values,
          ]),
        );
      }
      return vectors;
    },
  };
}
export function createCohereEmbeddingFamily(
  apiKey: string,
  dimensions = DEFAULT_EMBEDDING_DIMENSIONS,
): EmbeddingFamily {
  const model = "embed-v4.0";
  return {
    id: `cohere:${model}:${dimensions}`,
    provider: "cohere",
    model,
    version: "v4.0",
    dimensions,
    supportedImageMimeTypes: [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/gif",
    ],
    async embed(inputs, purpose, options) {
      options?.signal?.throwIfAborted();
      const result = await postJson(
        "https://api.cohere.com/v2/embed",
        { Authorization: `Bearer ${apiKey}` },
        {
          model,
          inputs: inputs.map((raw) => {
            const input = normalizedInput(raw);
            return {
              content: [
                ...(input.text ? [{ type: "text", text: input.text }] : []),
                ...input.images.map((image) => ({
                  type: "image_url",
                  image_url: { url: dataUrl(image) },
                })),
              ],
            };
          }),
          input_type: purpose === "query" ? "search_query" : "search_document",
          embedding_types: ["float"],
          output_dimension: dimensions,
        },
        `cohere/${model}`,
        options,
      );
      const embeddings = result.embeddings as
        | { float?: unknown; float_?: unknown }
        | undefined;
      return numberVectors(embeddings?.float ?? embeddings?.float_);
    },
  };
}
export function createVoyageEmbeddingFamily(apiKey: string): EmbeddingFamily {
  const model = "voyage-multimodal-3.5";
  return {
    id: `voyage:${model}:1024`,
    provider: "voyage",
    model,
    version: "3.5",
    dimensions: 1024,
    minSimilarity: VOYAGE_MULTIMODAL_MIN_SIMILARITY,
    supportedImageMimeTypes: [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/gif",
    ],
    async embed(inputs, purpose, options) {
      options?.signal?.throwIfAborted();
      const result = await postJson(
        "https://api.voyageai.com/v1/multimodalembeddings",
        { Authorization: `Bearer ${apiKey}` },
        {
          model,
          inputs: inputs.map((raw) => {
            const input = normalizedInput(raw);
            return {
              content: [
                ...(input.text ? [{ type: "text", text: input.text }] : []),
                ...input.images.map((image) => ({
                  type: "image_base64",
                  image_base64: dataUrl(image),
                })),
              ],
            };
          }),
          input_type: purpose,
          truncation: true,
        },
        `voyage/${model}`,
        options,
      );
      return numberVectors(result.embeddings);
    },
  };
}

function builderEmbeddingVectors(
  value: unknown,
  expectedCount: number,
): number[][] {
  if (!Array.isArray(value) || value.length !== expectedCount) {
    throw new Error("Embedding response was malformed.");
  }
  const vectors: (number[] | undefined)[] = new Array(expectedCount);
  for (const entry of value) {
    if (
      !entry ||
      typeof entry !== "object" ||
      !Number.isInteger((entry as { index?: unknown }).index)
    ) {
      throw new Error("Embedding response was malformed.");
    }
    const { index, embedding } = entry as {
      index: number;
      embedding?: unknown;
    };
    if (index < 0 || index >= expectedCount || vectors[index]) {
      throw new Error("Embedding response was malformed.");
    }
    const vector = numberVectors([embedding]).at(0);
    if (!vector || vector.length !== DEFAULT_EMBEDDING_DIMENSIONS) {
      throw new Error("Embedding response contained an invalid vector.");
    }
    vectors[index] = vector;
  }
  if (vectors.some((vector) => !vector)) {
    throw new Error("Embedding response was malformed.");
  }
  return vectors as number[][];
}

function builderEmbeddingFamily(
  auth: BuilderGatewayAuth,
  spec: BuilderEmbeddingModel,
): EmbeddingFamily {
  const { model } = spec;
  return {
    id: `builder:${model}:${DEFAULT_EMBEDDING_DIMENSIONS}`,
    provider: "builder",
    model,
    version: spec.version,
    dimensions: DEFAULT_EMBEDDING_DIMENSIONS,
    minSimilarity: spec.minSimilarity,
    ...(spec.supportedImageMimeTypes
      ? { supportedImageMimeTypes: [...spec.supportedImageMimeTypes] }
      : {}),
    documentBudget: {
      scope: {
        providerId: spec.budgetProviderId,
        tenantId: auth.spaceId ?? "builder",
        connectionId: createHash("sha256")
          .update(auth.authorization)
          .digest("hex")
          .slice(0, 24),
      },
      policy: spec.documentBudget,
    },
    async embed(inputs, purpose, options) {
      if (
        !spec.supportedImageMimeTypes &&
        inputs.some((input) => input.images?.length)
      ) {
        throw new Error(`Builder's ${model} model embeds text only.`);
      }
      const vectors: number[][] = [];
      const baseUrl = getBuilderEmbeddingsBaseUrl().replace(/\/$/, "");
      for (const batch of builderEmbeddingBatches(inputs)) {
        options?.signal?.throwIfAborted();
        const result = await postJson(
          `${baseUrl}/embeddings`,
          {
            Authorization: auth.authorization,
            ...(auth.spaceId ? { "x-builder-api-key": auth.spaceId } : {}),
            ...(auth.userId ? { "x-builder-user-id": auth.userId } : {}),
          },
          {
            model,
            inputType: purpose,
            inputs: batch.map((input) => {
              return {
                ...(input.text ? { text: input.text } : {}),
                images: input.images.map(({ mimeType, base64 }) => ({
                  mimeType,
                  data: base64,
                })),
              };
            }),
          },
          `builder/${model}`,
          options,
        );
        vectors.push(...builderEmbeddingVectors(result.data, batch.length));
      }
      return vectors;
    },
  };
}

/** Builder's multimodal model (voyage-multimodal-3.5), for text, images or both. */
export function createBuilderEmbeddingFamily(
  auth: BuilderGatewayAuth,
): EmbeddingFamily {
  return builderEmbeddingFamily(auth, BUILDER_MULTIMODAL_MODEL);
}

/**
 * Builder's text model (OpenAI text-embedding-3-small at 1024 dimensions),
 * for callers that embed text only. Its vectors don't match the multimodal
 * model's, so an index uses one or the other.
 */
export function createBuilderTextEmbeddingFamily(
  auth: BuilderGatewayAuth,
): EmbeddingFamily {
  return builderEmbeddingFamily(auth, BUILDER_TEXT_MODEL);
}
const EMBEDDING_CREDENTIALS = [
  {
    provider: "gemini",
    key: GEMINI_API_KEY,
    create: createGeminiEmbeddingFamily,
  },
  {
    provider: "cohere",
    key: "COHERE_API_KEY",
    create: createCohereEmbeddingFamily,
  },
  {
    provider: "voyage",
    key: "VOYAGE_API_KEY",
    create: createVoyageEmbeddingFamily,
  },
] as const;

export interface EmbeddingFamilyAvailability {
  families: EmbeddingFamily[];
  /**
   * Providers whose credentials could not be read. `service-providers` means
   * the organization's Embeddings choice could not be read, so no family can
   * be picked safely.
   */
  unavailableProviders: string[];
  /** The organization's Embeddings choice, or null when unset or outside an organization. */
  preferredProvider: ServiceProviderId<"embeddings"> | null;
}

export interface EmbeddingFamilyOptions {
  /**
   * The caller embeds text only, so Builder.io's family is its text model
   * rather than the multimodal one. Other providers' families don't change.
   */
  textOnly?: boolean;
}

export async function readEmbeddingFamilyAvailability(
  options: EmbeddingFamilyOptions = {},
): Promise<EmbeddingFamilyAvailability> {
  await prefetchSecrets(
    EMBEDDING_CREDENTIALS.flatMap(({ key }) => secretKeyNames(key)),
  ).catch(() => undefined);
  const resolved = await Promise.all(
    EMBEDDING_CREDENTIALS.map(async (credential) => {
      try {
        return {
          credential,
          detail: await resolveSecretWithAliasesDetailed(credential.key),
        };
      } catch {
        return {
          credential,
          detail: { value: null, lookupFailed: true },
        };
      }
    }),
  );
  const directFamilies = resolved.flatMap(({ credential, detail }) =>
    detail.value ? [credential.create(detail.value)] : [],
  );
  const unavailableProviders: string[] = resolved.flatMap(
    ({ credential, detail }) =>
      detail.lookupFailed && !detail.value ? [credential.provider] : [],
  );
  let builderFamily: EmbeddingFamily | null = null;
  try {
    const builderAuth = await resolveBuilderGatewayAuth();
    if (builderAuth) {
      builderFamily = options.textOnly
        ? createBuilderTextEmbeddingFamily(builderAuth)
        : createBuilderEmbeddingFamily(builderAuth);
    }
  } catch {
    unavailableProviders.push("builder");
  }
  let preferredProvider: ServiceProviderId<"embeddings"> | null = null;
  try {
    preferredProvider = await readServiceProviderChoice("embeddings");
  } catch {
    unavailableProviders.push(SERVICE_PROVIDERS_SETTING_KEY);
  }

  return {
    families: [...directFamilies, ...(builderFamily ? [builderFamily] : [])],
    unavailableProviders,
    preferredProvider,
  };
}

export async function availableEmbeddingFamilies(
  options: EmbeddingFamilyOptions = {},
): Promise<EmbeddingFamily[]> {
  const availability = await readEmbeddingFamilyAvailability(options);
  if (availability.unavailableProviders.length) {
    throw new Error(
      `Embedding credential lookup is temporarily unavailable for: ${availability.unavailableProviders.join(", ")}.`,
    );
  }
  return availability.families;
}
/**
 * The family to index and search with. The organization's choice wins, and a
 * choice whose provider isn't available returns null rather than another
 * family: vectors from a different provider don't match its index. Without a
 * choice, a single family is used as is, and several are picked in the order
 * Builder.io, Gemini, Cohere, Voyage. Families from other providers are never
 * picked among, only used when they are the only one.
 */
export function defaultEmbeddingFamily(
  families: readonly EmbeddingFamily[],
  preferredProvider?: string | null,
): EmbeddingFamily | null {
  if (preferredProvider) {
    return (
      families.find((family) => family.provider === preferredProvider) ?? null
    );
  }
  if (families.length === 1) return families[0] ?? null;
  for (const provider of SERVICE_PROVIDER_OPTIONS.embeddings) {
    const family = families.find(
      (candidate) => candidate.provider === provider,
    );
    if (family) return family;
  }
  return null;
}

/**
 * {@link defaultEmbeddingFamily} for the current request's credentials and
 * organization. Throws when a credential or the organization's choice could
 * not be read, like {@link availableEmbeddingFamilies}.
 */
export async function resolveDefaultEmbeddingFamily(
  options: EmbeddingFamilyOptions = {},
): Promise<EmbeddingFamily | null> {
  const availability = await readEmbeddingFamilyAvailability(options);
  if (availability.unavailableProviders.length) {
    throw new Error(
      `Embedding credential lookup is temporarily unavailable for: ${availability.unavailableProviders.join(", ")}.`,
    );
  }
  return defaultEmbeddingFamily(
    availability.families,
    availability.preferredProvider,
  );
}
