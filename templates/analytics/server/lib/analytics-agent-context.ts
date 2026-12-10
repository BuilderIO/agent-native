import { createHash } from "node:crypto";

import {
  availableEmbeddingFamilies,
  defaultEmbeddingFamily,
  type EmbeddingFamily,
} from "@agent-native/core/embeddings";
import { getActiveEmbeddingSet } from "@agent-native/creative-context/store";

import {
  candidateQueryPriority,
  relevanceTerms,
  searchAnalyticsDictionaryCatalog,
  searchTerms,
  type AnalyticsQueryCatalogCandidate,
  type DbtSemanticLayerSearchStatus,
} from "./analytics-query-catalog";
import { withSourceLeadersFirst } from "./analytics-sources";
import { renderDataDictionary } from "./data-dictionary-context";
import {
  loadDbtMetricCatalog,
  type DbtSemanticLayerFacts,
} from "./dbt-metric-catalog";

const CATALOG_CANDIDATE_LIMIT = 24;
const PROMPT_CANDIDATE_LIMIT = 8;
const FALLBACK_CANDIDATE_LIMIT = 2;
const MAX_REFERENCE_CONTENT_CHARS = 4_000;
const MAX_EMBEDDING_CACHE_ENTRIES = 256;
const MAX_EMBEDDING_SUMMARY_CHARS = 400;
const DOCUMENT_EMBEDDING_TIMEOUT_MS = 15_000;
const DBT_PREFETCH_WAIT_MS = 600;

export interface AnalyticsPromptCandidate {
  id: string;
  description: string;
  metadata: Record<string, string>;
  name: string;
  scope: string;
  content: string;
}

/** `empty` is a completed lookup that found nothing; `timed_out` and `failed`
 *  are lookups that did not complete (`failed` includes one that returned hits
 *  while a source was unavailable), so "nothing relevant" is never inferred. */
export type AnalyticsPrefetchStatus = "ok" | "empty" | "timed_out" | "failed";

/** What the outcome event records; `unrecorded` is a run that reported no status. */
export type AnalyticsRunPrefetchStatus = AnalyticsPrefetchStatus | "unrecorded";

export interface AnalyticsPromptReferences {
  jevPromptCandidates: AnalyticsPromptCandidate[];
  jevFallbackCandidateIds: string[];
  prefetchStatus: AnalyticsPrefetchStatus;
  contextNote?: string;
}

const CATALOG_TOOL_NAMES = new Set([
  "find-data",
  "search-analytics-query-catalog",
  "search-dashboard-references",
  "get-sql-dashboard",
  "get-explorer-dashboard",
  "list-sql-dashboards",
  "list-dashboard-usage-stats",
  "list-data-dictionary",
  "search-bigquery-schema",
]);
const QUERY_TOOL_NAMES = new Set([
  "bigquery",
  "query-agent-native-analytics",
  "query-dashboard-panel",
  "query-postgres",
  "query-staged-dataset",
]);
const NON_QUERY_GROUNDING_ACTION_NAMES = new Set([
  "content-calendar-schema",
  "get-monitor",
  "get-monitor-stats",
  "hubspot-pipelines",
  "list-connected-database-tables",
  "list-monitors",
  "run-monitor-check",
  "test-custom-api-connection",
]);

export function summarizeAnalyticsRun(input: {
  events: readonly unknown[];
  preloadedReferenceCount: number;
  prefetchStatus: AnalyticsRunPrefetchStatus;
  groundingActionNames: readonly string[];
}): Record<string, number | boolean | string> {
  type ToolEvent = {
    type: "tool_start" | "tool_done";
    tool: string;
    id?: string;
    isError?: boolean;
  };
  const toolEvents = input.events.flatMap((entry): ToolEvent[] => {
    if (!entry || typeof entry !== "object") return [];
    const event = (entry as { event?: unknown }).event;
    if (!event || typeof event !== "object") return [];
    const value = event as Record<string, unknown>;
    if (
      (value.type !== "tool_start" && value.type !== "tool_done") ||
      typeof value.tool !== "string"
    ) {
      return [];
    }
    return [
      {
        type: value.type,
        tool: value.tool,
        ...(typeof value.id === "string" ? { id: value.id } : {}),
        ...(typeof value.isError === "boolean"
          ? { isError: value.isError }
          : {}),
      },
    ];
  });
  const startedTools = toolEvents.filter(
    (event) => event.type === "tool_start",
  );
  const completedTools = toolEvents.filter(
    (event) => event.type === "tool_done",
  );
  const queryToolNames = new Set([
    ...QUERY_TOOL_NAMES,
    ...input.groundingActionNames.filter(
      (name) => !NON_QUERY_GROUNDING_ACTION_NAMES.has(name),
    ),
  ]);
  const queries = startedTools.filter(
    (event) =>
      queryToolNames.has(String(event.tool)) &&
      !CATALOG_TOOL_NAMES.has(String(event.tool)),
  );
  const toolSearchCalls = startedTools.filter((event) =>
    /^tool[-_]search(?:$|[-_])/.test(String(event.tool)),
  ).length;
  const properties: Record<string, number | boolean | string> = {
    preloaded_reference_count: Math.max(
      0,
      Math.floor(input.preloadedReferenceCount),
    ),
    prefetch_status: input.prefetchStatus,
    tool_search_calls: toolSearchCalls,
    catalog_calls: startedTools.filter((event) =>
      CATALOG_TOOL_NAMES.has(String(event.tool)),
    ).length,
    query_calls: queries.length,
  };
  const firstQuery = queries[0];
  const firstQueryDone = firstQuery
    ? typeof firstQuery.id === "string"
      ? completedTools.find(
          (event) =>
            event.tool === firstQuery.tool && event.id === firstQuery.id,
        )
      : undefined
    : undefined;
  const firstQueryError = firstQueryDone?.isError;
  if (typeof firstQueryError === "boolean") {
    properties.first_query_errored = firstQueryError;
  }
  return properties;
}

const documentEmbeddingCache = new Map<string, number[]>();
const pendingDocumentEmbeddings = new Map<string, Promise<number[]>>();

function jsonText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  const serialized = JSON.stringify(value);
  if (typeof serialized !== "string") {
    throw new Error("Saved dashboard query is not JSON-serializable.");
  }
  return serialized;
}

function candidateContent(candidate: AnalyticsQueryCatalogCandidate): string {
  const staleSourceIndex =
    candidate.kind === "data-dictionary" &&
    candidate.origin === "source-index" &&
    candidate.sourceIndexStale === true;
  const lines = [
    "Retrieved Analytics reference. Use it to guide metric definitions and query shape; run a live source query before reporting values.",
    ...(staleSourceIndex
      ? [
          `Stale generated metadata (${candidate.sourceIndexAgeDays ?? "unknown age"} days old; refresh threshold ${candidate.sourceIndexStaleAfterDays ?? "unknown"} days). Treat this entry only as a search lead; it does not establish current source existence, scope, grain, joins, or availability. Verify live schema and owner-approved definitions before querying.`,
        ]
      : []),
  ];
  if (candidate.kind === "data-dictionary") {
    const repository = candidate.dbtRepository;
    lines.push(
      candidate.dbtSemanticLayer
        ? `${dbtSemanticLayerLabel(candidate.dbtSemanticLayer)}.`
        : "",
      candidate.dbtSemanticLayer
        ? [
            candidate.dbtSemanticLayer.metricType
              ? `Metric type: ${candidate.dbtSemanticLayer.metricType}.`
              : "",
            candidate.dbtSemanticLayer.dimensions.length
              ? `Dimensions: ${candidate.dbtSemanticLayer.dimensions.join(", ")}.`
              : "",
            candidate.dbtSemanticLayer.granularities.length
              ? `Time granularities: ${candidate.dbtSemanticLayer.granularities.join(", ")}.`
              : "",
          ]
            .filter(Boolean)
            .join(" ")
        : "",
      repository
        ? `Also in the dbt repository index (source ${repository.source ?? "not recorded"}; path ${repository.sourcePath ?? "not recorded"}; revision ${repository.sourceRevision ?? "not recorded"}; repository metadata ${repository.stale ? "stale" : "within refresh window or unreported"}).`
        : "",
      renderDataDictionary([
        {
          metric: candidate.metric,
          definition: candidate.definition,
          source: candidate.source,
          action: candidate.action,
          table: candidate.table,
          columnsUsed: candidate.columnsUsed,
          queryTemplate: candidate.queryTemplate,
          knownGotchas: candidate.knownGotchas,
          commonQuestions: candidate.commonQuestions,
          cuts: candidate.cuts,
          joinPattern: candidate.joinPattern,
          updateFrequency: candidate.updateFrequency,
          dataLag: candidate.dataLag,
          dependencies: candidate.dependencies,
          validDateRange: candidate.validDateRange,
          owner: candidate.owner,
          grain: candidate.grain,
          entryType: candidate.entryType,
          status: candidate.status,
          approved: candidate.approved,
          aiGenerated: candidate.aiGenerated,
          sourceKind: candidate.sourceKind,
          semanticModel: candidate.semanticModel,
        },
      ]),
      candidate.semanticScope
        ? staleSourceIndex
          ? `Unverified scope claim from stale source-index metadata: ${candidate.semanticScope}.`
          : `Subject scope: ${candidate.semanticScope}.`
        : "",
      candidate.origin === "source-index"
        ? `${candidate.sourceKind === "dbt" ? "Parsed from the dbt repository. " : ""}Source metadata freshness timestamp: ${candidate.sourceIndexGeneratedAt ?? "unknown time"}; age: ${candidate.sourceIndexAgeDays ?? "unknown"} days; freshness: ${staleSourceIndex ? "stale" : "within refresh window or unreported"}; source revisions: ${candidate.sourceIndexSources ?? "not recorded"}; source path: ${candidate.sourcePath ?? "not recorded"}; entry revision: ${candidate.sourceRevision ?? "not recorded"}. ${
            candidate.sourceKind === "dbt" && candidate.entryType === "metric"
              ? "Repository metadata is not proof the metric is deployed; query it with `query-dbt-semantic-metric`, which reports when it is not."
              : "Static metadata is a search aid, not proof of runtime behavior; verify model grain, lineage, and current live schema before SQL."
          }`
        : "",
      candidate.source?.toLowerCase().includes("bigquery")
        ? "Source dialect: BigQuery GoogleSQL; use STRING, not TEXT, and avoid ILIKE."
        : "",
      candidate.action ? `Query action: ${candidate.action}` : "",
    );
  } else {
    lines.push(
      `Reference type: ${candidate.origin === "saved-dashboard" ? "saved dashboard" : "dashboard template"} panel`,
      `Dashboard: ${candidate.dashboardTitle}`,
      candidate.dashboardDescription
        ? `Dashboard purpose: ${candidate.dashboardDescription}`
        : "",
      `Panel: ${candidate.panelTitle}`,
      candidate.panelDescription
        ? `Panel purpose: ${candidate.panelDescription}`
        : "",
      candidate.source ? `Source: ${candidate.source}` : "",
      candidate.timeScope ? `Time scope: ${candidate.timeScope}` : "",
      `Certification: ${candidate.dashboardCertified ? "certified" : "not certified"}`,
      candidate.query ? `Query: ${jsonText(candidate.query)}` : "",
    );
  }
  return lines.filter(Boolean).join("\n").slice(0, MAX_REFERENCE_CONTENT_CHARS);
}

function candidateEmbeddingSummary(
  candidate: AnalyticsQueryCatalogCandidate,
): string {
  const fields =
    candidate.kind === "data-dictionary"
      ? [
          `Metric: ${candidate.metric}`,
          candidate.definition,
          candidate.source ? `Source: ${candidate.source}` : "",
          candidate.table ? `Table: ${candidate.table}` : "",
          candidate.entryType ? `Entry type: ${candidate.entryType}` : "",
          candidate.grain ? `Grain: ${candidate.grain}` : "",
          candidate.primaryEntity
            ? `Primary entity: ${candidate.primaryEntity}`
            : "",
          candidate.timeDimension
            ? `Time dimension: ${candidate.timeDimension}`
            : "",
          candidate.semanticModel
            ? `Semantic model: ${candidate.semanticModel}`
            : "",
          candidate.columnsUsed ? `Columns: ${candidate.columnsUsed}` : "",
          candidate.owner ? `Owner: ${candidate.owner}` : "",
          candidate.semanticScope
            ? `Subject scope: ${candidate.semanticScope}`
            : "",
        ]
      : [
          `Dashboard: ${candidate.dashboardTitle}`,
          `Panel: ${candidate.panelTitle}`,
          candidate.panelDescription,
          candidate.source ? `Source: ${candidate.source}` : "",
        ];
  return fields
    .filter(Boolean)
    .join(". ")
    .replace(/\s+/g, " ")
    .slice(0, MAX_EMBEDDING_SUMMARY_CHARS);
}

function dbtSemanticLayerLabel(facts: DbtSemanticLayerFacts): string {
  const connections = facts.connections
    .map((connection) => `${connection.label} (connectionId=${connection.id})`)
    .join(", ");
  return `dbt Semantic Layer metric (live, ${facts.connections.length === 1 ? "connection" : "connections"} ${connections}); query with \`query-dbt-semantic-metric\` metricName=${facts.metricName}${facts.connections.length === 1 ? "" : " and one connectionId"}`;
}

function dataDictionaryOriginLabel(
  candidate: Extract<
    AnalyticsQueryCatalogCandidate,
    { kind: "data-dictionary" }
  >,
): string {
  if (candidate.origin === "dbt-semantic-layer") return "dbt Semantic Layer";
  if (candidate.origin === "source-index") {
    return candidate.sourceKind === "dbt"
      ? "dbt repository index"
      : "Source index";
  }
  return "Data dictionary";
}

function candidateName(candidate: AnalyticsQueryCatalogCandidate): string {
  return candidate.kind === "data-dictionary"
    ? `${dataDictionaryOriginLabel(candidate)}: ${candidate.metric}`
    : `${candidate.dashboardTitle}: ${candidate.panelTitle}`;
}

function candidateStableKey(candidate: AnalyticsQueryCatalogCandidate): string {
  return candidate.kind === "data-dictionary"
    ? `dict:${candidate.origin}:${candidate.id}`
    : `panel:${candidate.origin}:${candidate.dashboardId}:${candidate.panelId}`;
}

function compareStableKeys(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function candidateEmbeddingKey(
  family: EmbeddingFamily,
  content: string,
): string {
  const digest = createHash("sha256").update(content).digest("hex");
  return `${family.id}:${family.model}:${family.version}:${digest}`;
}

function validVector(value: unknown, dimensions: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === dimensions &&
    value.every((item) => typeof item === "number" && Number.isFinite(item))
  );
}

function cosineSimilarity(left: number[], right: number[]): number | null {
  if (left.length !== right.length || left.length === 0) return null;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index]!;
    const b = right[index]!;
    dot += a * b;
    leftNorm += a * a;
    rightNorm += b * b;
  }
  if (leftNorm === 0 || rightNorm === 0) return null;
  return dot / Math.sqrt(leftNorm * rightNorm);
}

async function resolveEmbeddingFamily(
  deadlineAt: number,
): Promise<EmbeddingFamily | null> {
  const families = await availableEmbeddingFamilies();
  if (Date.now() >= deadlineAt || families.length === 0) return null;
  const activeSet = await getActiveEmbeddingSet();
  if (Date.now() >= deadlineAt) return null;
  if (!activeSet) return defaultEmbeddingFamily(families);
  return (
    families.find(
      (family) =>
        family.id === activeSet.family &&
        family.model === activeSet.model &&
        family.version === activeSet.version &&
        family.dimensions === activeSet.dimensions,
    ) ?? null
  );
}

function startDocumentEmbeddings(
  family: EmbeddingFamily,
  entries: [key: string, text: string][],
): void {
  const batch = Promise.resolve()
    .then(() =>
      family.embed(
        entries.map(([, text]) => ({ text })),
        "document",
        { signal: AbortSignal.timeout(DOCUMENT_EMBEDDING_TIMEOUT_MS) },
      ),
    )
    .then((embedded) => {
      if (
        embedded.length !== entries.length ||
        embedded.some((vector) => !validVector(vector, family.dimensions))
      ) {
        throw new Error(
          "Embedding provider returned invalid Analytics vectors.",
        );
      }
      const vectors = new Map<string, number[]>();
      const embeddedVectors = embedded.values();
      for (const [key] of entries) {
        const next = embeddedVectors.next();
        if (next.done) break;
        vectors.set(key, next.value);
        if (documentEmbeddingCache.size >= MAX_EMBEDDING_CACHE_ENTRIES) {
          const oldest = documentEmbeddingCache.keys().next().value;
          if (oldest !== undefined) documentEmbeddingCache.delete(oldest);
        }
        documentEmbeddingCache.set(key, next.value);
      }
      return vectors;
    })
    .finally(() => {
      for (const [key] of entries) pendingDocumentEmbeddings.delete(key);
    });
  for (const [key] of entries) {
    const vector = batch.then((vectors) => {
      const embeddedVector = vectors.get(key);
      if (!embeddedVector) {
        throw new Error("Analytics document embeddings were not returned.");
      }
      return embeddedVector;
    });
    vector.catch(() => {});
    pendingDocumentEmbeddings.set(key, vector);
  }
}

async function embedDocuments(
  family: EmbeddingFamily,
  documents: string[],
  stats: { uncached: number },
): Promise<number[][]> {
  const keyed = documents.map(
    (content) => [candidateEmbeddingKey(family, content), content] as const,
  );
  const missing = new Map<string, string>();
  for (const [key, content] of keyed) {
    if (
      !documentEmbeddingCache.has(key) &&
      !pendingDocumentEmbeddings.has(key)
    ) {
      missing.set(key, content);
    }
  }
  stats.uncached = keyed.filter(
    ([key]) => !documentEmbeddingCache.has(key),
  ).length;
  if (missing.size > 0) startDocumentEmbeddings(family, [...missing]);

  return Promise.all(
    keyed.map(([key]) => {
      const vector =
        documentEmbeddingCache.get(key) ?? pendingDocumentEmbeddings.get(key);
      if (!vector) {
        throw new Error("Analytics document embeddings were not returned.");
      }
      return vector;
    }),
  );
}

interface QueryEmbedding {
  family: Promise<EmbeddingFamily | null>;
  vector: Promise<number[] | null>;
  vectorReady: boolean;
  abort(): void;
}

function startQueryEmbedding(
  request: string,
  deadlineAt: number,
): QueryEmbedding {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    Math.max(0, deadlineAt - Date.now()),
  );
  const family = resolveEmbeddingFamily(deadlineAt);
  const embedding: QueryEmbedding = {
    family,
    vector: family
      .then(async (resolved) => {
        if (!resolved || controller.signal.aborted) return null;
        const [vector] = await resolved.embed([{ text: request }], "query", {
          signal: controller.signal,
        });
        if (!validVector(vector, resolved.dimensions)) {
          throw new Error(
            "Embedding provider returned an invalid Analytics query vector.",
          );
        }
        embedding.vectorReady = true;
        return vector;
      })
      .finally(() => clearTimeout(timeout)),
    vectorReady: false,
    abort: () => controller.abort(),
  };
  family.catch(() => {});
  embedding.vector.catch(() => {});
  return embedding;
}

async function rankWithEmbeddings(
  request: string,
  candidates: AnalyticsQueryCatalogCandidate[],
  queryEmbedding: QueryEmbedding,
  signal: AbortSignal,
  documents: { uncached: number },
): Promise<RankedCandidate[]> {
  const family = await queryEmbedding.family;
  signal.throwIfAborted();
  if (!family || candidates.length === 0) {
    return candidates.map((candidate) => ({ candidate }));
  }
  const contents = candidates.map(candidateEmbeddingSummary);
  const [queryVector, documentVectors] = await Promise.all([
    queryEmbedding.vector,
    embedDocuments(family, contents, documents),
  ]);
  signal.throwIfAborted();
  if (!queryVector) return candidates.map((candidate) => ({ candidate }));
  const scores = documentVectors.map((vector) =>
    cosineSimilarity(queryVector, vector),
  );
  if (scores.some((score) => score === null || !Number.isFinite(score))) {
    throw new Error("Analytics embedding similarity could not be calculated.");
  }
  return candidates
    .map((candidate, index) => ({
      candidate,
      similarity: scores[index]!,
      lexicalScore: candidate.score,
      ...candidateQueryPriority(candidate, request),
      stableKey: candidateStableKey(candidate),
    }))
    .sort((left, right) => {
      return (
        right.rosterSpecificity - left.rosterSpecificity ||
        right.membershipRowSpecificity - left.membershipRowSpecificity ||
        right.rankingTier - left.rankingTier ||
        right.trust - left.trust ||
        right.activeSubsetSpecificity - left.activeSubsetSpecificity ||
        right.scope - left.scope ||
        right.similarity - left.similarity ||
        right.lexicalScore - left.lexicalScore ||
        compareStableKeys(left.stableKey, right.stableKey)
      );
    });
}

function jevDescription(
  candidate: AnalyticsQueryCatalogCandidate,
  retrievalRank: number,
  similarity?: number,
): string {
  if (candidate.kind === "data-dictionary" && candidate.dbtSemanticLayer) {
    const similarityText =
      similarity === undefined
        ? ""
        : `; embedding similarity ${similarity.toFixed(3)}`;
    return `Analytics ${dbtSemanticLayerLabel(candidate.dbtSemanticLayer)}${candidate.dbtRepository ? "; also in the dbt repository index" : ""}; retrieval rank ${retrievalRank}${similarityText}. ${candidateEmbeddingSummary(candidate)}`.slice(
      0,
      MAX_EMBEDDING_SUMMARY_CHARS,
    );
  }
  const kind =
    candidate.kind === "data-dictionary"
      ? candidate.origin === "source-index"
        ? candidate.sourceKind === "dbt"
          ? "dbt repository index entry"
          : "generated source-index entry"
        : "dictionary entry"
      : "dashboard panel";
  const trust =
    candidate.kind === "data-dictionary"
      ? candidate.approved
        ? "approved"
        : candidate.origin === "source-index" && candidate.sourceKind === "dbt"
          ? "parsed from the dbt repository, not approved in Analytics"
          : candidate.aiGenerated
            ? "AI generated and unapproved"
            : "unreviewed"
      : candidate.dashboardCertified
        ? "certified"
        : "not certified";
  const scope =
    candidate.kind === "data-dictionary" && candidate.semanticScope
      ? `; subject scope ${candidate.semanticScope}`
      : "";
  const similarityText =
    similarity === undefined
      ? ""
      : `; embedding similarity ${similarity.toFixed(3)}`;
  return `Analytics ${kind}; retrieval rank ${retrievalRank}${similarityText}; ${trust}${scope}. ${candidateEmbeddingSummary(candidate)}`.slice(
    0,
    MAX_EMBEDDING_SUMMARY_CHARS,
  );
}

type RankedCandidate = {
  candidate: AnalyticsQueryCatalogCandidate;
  similarity?: number;
  lexicalScore?: number;
  rosterSpecificity?: number;
  membershipRowSpecificity?: number;
  rankingTier?: number;
  trust?: number;
  activeSubsetSpecificity?: number;
  scope?: number;
};

function noPromptReferences(
  prefetchStatus: AnalyticsPrefetchStatus,
  contextNote?: string,
): AnalyticsPromptReferences {
  return {
    jevPromptCandidates: [],
    jevFallbackCandidateIds: [],
    prefetchStatus,
    ...(contextNote ? { contextNote } : {}),
  };
}

function dbtMetricDirectoryNote(
  dbt: DbtSemanticLayerSearchStatus | null | undefined,
): string | undefined {
  if (!dbt?.metrics?.length) return undefined;
  const connections = dbt.connections
    .filter((connection) => connection.status !== "failed")
    .map(({ label, id }) => `${label} (\`${id}\`)`)
    .join(", ");
  return [
    `Live dbt Semantic Layer metrics${dbt.status === "partial" ? " (catalog partly unreadable; more may exist)" : ""}. These are owner-defined: when one measures what the user asks, query it with \`query-dbt-semantic-metric\`${connections ? ` on ${connections}` : ""}.`,
    ...dbt.metrics.map(
      ({ name, type, summary }) =>
        `- ${name}${type ? ` (${type.toLowerCase()})` : ""}${summary ? `: ${summary}` : ""}`,
    ),
  ].join("\n");
}

/** Core frames recent turns with these labels; they are not part of the ask,
 *  and as search terms ("user", "request") they match unrelated references. */
function retrievalQuery(request: string): string {
  return request
    .replace(/^(?:Recent user requests|Current request):[ \t]*/gm, "")
    .replace(/^User:[ \t]*/gm, "")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

// Core injects an unranked reference only at this similarity
// (MIN_ANALYTICS_REFERENCE_SIMILARITY in prompt-resources.ts); the fallback
// ids this file hands over must clear the same bar.
const MIN_REFERENCE_SIMILARITY = 0.35;

function candidateTitle(candidate: AnalyticsQueryCatalogCandidate): string {
  return candidate.kind === "data-dictionary"
    ? candidate.metric
    : candidate.panelTitle;
}

/** Without embeddings, a reference is relevant when it matched two distinct
 *  terms of the ask. An ask with one term ("what's our NRR") has no second term
 *  to match, so the reference must be named for it. */
function clearsRelevanceBar(
  { candidate, similarity }: RankedCandidate,
  terms: ReadonlySet<string>,
): boolean {
  if (similarity !== undefined) return similarity >= MIN_REFERENCE_SIMILARITY;
  const matched = candidate.matchedTerms.filter((term) => terms.has(term));
  if (matched.length >= 2) return true;
  return (
    terms.size === 1 &&
    matched.length === 1 &&
    searchTerms(candidateTitle(candidate)).includes(matched[0]!)
  );
}

async function beforeDeadline<T>(
  work: (signal: AbortSignal) => Promise<T>,
  deadlineAt: number,
): Promise<{ status: "completed"; value: T } | { status: "expired" }> {
  const remaining = deadlineAt - Date.now();
  if (remaining <= 0) return { status: "expired" };
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const result = await Promise.race([
    Promise.resolve()
      .then(() => work(controller.signal))
      .then((value) => ({ status: "completed" as const, value })),
    new Promise<{ status: "expired" }>((resolve) => {
      timeout = setTimeout(() => {
        controller.abort();
        resolve({ status: "expired" });
      }, remaining);
    }),
  ]);
  if (timeout) clearTimeout(timeout);
  return result;
}

export async function retrieveAnalyticsPromptReferences(input: {
  request: string;
  email: string;
  orgId: string | null;
  deadlineAt?: number;
}): Promise<AnalyticsPromptReferences> {
  const deadlineAt = input.deadlineAt ?? Date.now() + 1_300;
  const request = retrievalQuery(input.request);
  const dbtLookup = loadDbtMetricCatalog({
    orgId: input.orgId,
    waitUntil: deadlineAt,
    maxWaitMs: DBT_PREFETCH_WAIT_MS,
  });
  let searchResults: AnalyticsQueryCatalogCandidate[];
  // A source that is unavailable, partial, or truncated can hide references
  // the other source's hits cannot stand in for, so neither "empty" nor "ok"
  // holds even when this lookup found candidates.
  let catalogComplete: boolean;
  let dbtStatus: "complete" | "pending" | "failed";
  let contextNote: string | undefined;
  const searchStartedAt = performance.now();
  const pendingSearch = beforeDeadline(
    (signal) =>
      searchAnalyticsDictionaryCatalog({
        search: request,
        email: input.email,
        orgId: input.orgId,
        limit: CATALOG_CANDIDATE_LIMIT,
        signal,
        liveDbtMetrics: dbtLookup,
      }),
    deadlineAt,
  );
  const queryEmbedding = startQueryEmbedding(request, deadlineAt);
  let catalogMs: number;
  try {
    const search = await pendingSearch;
    catalogMs = Math.round(performance.now() - searchStartedAt);
    if (search.status === "expired") {
      queryEmbedding.abort();
      console.warn(
        "[analytics] Reference catalog exceeded the context budget.",
      );
      return noPromptReferences("timed_out");
    }
    searchResults = search.value.candidates;
    catalogComplete =
      search.value.dictionarySearchStatus === "available" &&
      !search.value.truncated &&
      !search.value.dictionarySearchTruncated;
    contextNote = dbtMetricDirectoryNote(search.value.dbtSemanticLayer);
    const dbt = search.value.dbtSemanticLayer?.status;
    dbtStatus =
      dbt === "pending"
        ? "pending"
        : dbt === "partial" || dbt === "unavailable"
          ? "failed"
          : "complete";
  } catch (error) {
    queryEmbedding.abort();
    console.warn(
      "[analytics] Reference catalog unavailable; continuing without preload.",
      error instanceof Error ? error.message : "unknown error",
    );
    return noPromptReferences("failed");
  }
  const completeStatus = (found: "ok" | "empty"): AnalyticsPrefetchStatus =>
    !catalogComplete || dbtStatus === "failed"
      ? "failed"
      : dbtStatus === "pending"
        ? "timed_out"
        : found;
  if (searchResults.length === 0) {
    queryEmbedding.abort();
    return noPromptReferences(completeStatus("empty"), contextNote);
  }

  let ranked: RankedCandidate[] = searchResults.map((candidate) => ({
    candidate,
  }));
  const documents = { uncached: searchResults.length };
  try {
    const semanticRanking = await beforeDeadline(
      (signal) =>
        rankWithEmbeddings(
          request,
          searchResults,
          queryEmbedding,
          signal,
          documents,
        ),
      deadlineAt,
    );
    if (semanticRanking.status === "completed") {
      ranked = semanticRanking.value;
    } else {
      console.warn(
        `[analytics] Embedding ranking exceeded the context budget; keeping catalog order. catalogMs=${catalogMs} queryVector=${queryEmbedding.vectorReady ? "ready" : "pending"} uncachedDocuments=${documents.uncached}/${searchResults.length}`,
      );
    }
  } catch (error) {
    console.warn(
      "[analytics] Semantic reference ranking unavailable; keeping catalog ranking.",
      error instanceof Error ? error.message : "unknown error",
    );
  }

  const shortlisted = withSourceLeadersFirst(
    ranked,
    ({ candidate }) => candidate,
  ).slice(0, PROMPT_CANDIDATE_LIMIT);
  const jevPromptCandidates = shortlisted.map(
    ({ candidate, similarity }, index) => {
      const id = `analytics-reference-${index + 1}`;
      return {
        id,
        description: jevDescription(candidate, index + 1, similarity),
        metadata: {
          kind: "analytics-reference",
          referenceType: candidate.kind,
          retrievalRank: String(index + 1),
          ...(similarity === undefined
            ? {}
            : { similarity: similarity.toFixed(3) }),
        },
        name: candidateName(candidate),
        scope: "analytics-catalog",
        content: candidateContent(candidate),
      };
    },
  );

  const terms = new Set(relevanceTerms(request));
  return {
    jevPromptCandidates,
    jevFallbackCandidateIds: jevPromptCandidates
      .filter((_, index) => clearsRelevanceBar(shortlisted[index]!, terms))
      .slice(0, FALLBACK_CANDIDATE_LIMIT)
      .map((candidate) => candidate.id),
    prefetchStatus: completeStatus("ok"),
    ...(contextNote ? { contextNote } : {}),
  };
}
