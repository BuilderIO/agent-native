import { resolveWorkspaceConnectionsForApp } from "@agent-native/core/workspace-connections";

import {
  DBT_ENVIRONMENT_CONFIG_KEY,
  dbtConnectionReadinessReason,
  safeDbtMessage,
  type DbtConnectionReadiness,
} from "./dbt-connection.js";
import { rowReadiness, tokenConfiguredFor } from "./dbt-readiness.js";
import { executeProviderApiRequest } from "./provider-api.js";
import { ANALYTICS_APP_ID } from "./provider-credentials.js";

const CATALOG_TTL_MS = 10 * 60_000;
const CATALOG_STALE_MS = 60 * 60_000;
const CATALOG_FETCH_TIMEOUT_MS = 15_000;
const CATALOG_PAGE_TIMEOUT_MS = 5_000;
const MAX_CATALOG_PAGES = 10;
const MAX_CACHED_CATALOGS = 64;
const MAX_DESCRIPTION_CHARS = 1_000;
const MAX_DIMENSIONS = 60;

const LIST_METRICS = `query AnalyticsMetricCatalog($environmentId: BigInt!, $pageNum: Int!) {
  metricsPaginated(environmentId: $environmentId, pageNum: $pageNum, pageSize: 100) {
    items { name description type dimensions { name } queryableGranularities }
    totalItems
    totalPages
  }
}`;

const NOT_CONFIGURED = new Set<DbtConnectionReadiness>([
  "not_connected",
  "token_missing",
  "environment_missing",
  "disabled",
]);

export interface DbtLiveMetric {
  name: string;
  description?: string;
  type?: string;
  dimensions: string[];
  granularities: string[];
}

export interface DbtCatalogConnection {
  id: string;
  label: string;
}

type FetchedCatalog =
  | {
      status: "ready" | "truncated";
      metrics: DbtLiveMetric[];
      totalItems: number;
    }
  | { status: "failed"; message: string };

export type DbtConnectionMetricCatalog = FetchedCatalog & {
  connection: DbtCatalogConnection;
};

export type DbtMetricLookup =
  | { status: "no-connection" }
  | { status: "not-configured" }
  | { status: "unavailable"; message: string }
  | { status: "pending" }
  | { status: "loaded"; catalogs: DbtConnectionMetricCatalog[] };

export function dbtMetricLookupComplete(lookup: DbtMetricLookup): boolean {
  if (lookup.status === "loaded") {
    return lookup.catalogs.every((catalog) => catalog.status === "ready");
  }
  return (
    lookup.status === "no-connection" || lookup.status === "not-configured"
  );
}

const catalogCache = new Map<
  string,
  { expiresAt: number; catalog: FetchedCatalog }
>();
const pendingCatalogs = new Map<string, Promise<FetchedCatalog>>();

export function clearDbtMetricCatalogCache(): void {
  catalogCache.clear();
  pendingCatalogs.clear();
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function parseMetric(value: unknown): DbtLiveMetric | null {
  const item = record(value);
  const name = typeof item.name === "string" ? item.name.trim() : "";
  if (!name) return null;
  const description =
    typeof item.description === "string"
      ? item.description.replace(/\s+/g, " ").trim()
      : "";
  return {
    name,
    ...(description
      ? { description: description.slice(0, MAX_DESCRIPTION_CHARS) }
      : {}),
    ...(typeof item.type === "string" && item.type.trim()
      ? { type: item.type.trim() }
      : {}),
    dimensions: (Array.isArray(item.dimensions) ? item.dimensions : [])
      .map((dimension) => record(dimension).name)
      .filter((name): name is string => typeof name === "string" && !!name)
      .slice(0, MAX_DIMENSIONS),
    granularities: (Array.isArray(item.queryableGranularities)
      ? item.queryableGranularities
      : []
    )
      .filter((grain): grain is string => typeof grain === "string")
      .map((grain) => grain.toUpperCase()),
  };
}

type MetricPage =
  | {
      status: "page";
      items: DbtLiveMetric[];
      totalItems: number;
      totalPages: number;
    }
  | { status: "empty-manifest" };

async function readMetricPage(
  connectionId: string,
  environmentId: string,
  pageNum: number,
  signal: AbortSignal,
): Promise<MetricPage> {
  const result = record(
    await executeProviderApiRequest({
      provider: "dbt",
      method: "POST",
      path: "/api/graphql",
      body: { query: LIST_METRICS, variables: { environmentId, pageNum } },
      connectionId,
      timeoutMs: CATALOG_PAGE_TIMEOUT_MS,
      maxBytes: 500_000,
      signal,
    }),
  );
  const response = record(result.response);
  const body = record(response.json);
  const errors = (Array.isArray(body.errors) ? body.errors : [])
    .map((error) => record(error).message)
    .filter((message): message is string => typeof message === "string");
  if (errors.some((message) => /empty semantic manifest/i.test(message))) {
    return { status: "empty-manifest" };
  }
  if (response.ok !== true) {
    throw new Error(
      `The dbt Semantic Layer request failed${typeof response.status === "number" ? ` with HTTP ${response.status}` : ""}${errors.length ? `: ${safeDbtMessage(errors.join("; "))}` : ""}.`,
    );
  }
  if (response.truncated === true) {
    throw new Error(
      "The dbt Semantic Layer truncated a metric catalog page at 500 KB.",
    );
  }
  if (errors.length) {
    throw new Error(
      `The dbt Semantic Layer returned a GraphQL error: ${safeDbtMessage(errors.join("; "))}`,
    );
  }
  const page = record(record(body.data).metricsPaginated);
  if (
    !Array.isArray(page.items) ||
    typeof page.totalItems !== "number" ||
    !Number.isSafeInteger(page.totalItems) ||
    typeof page.totalPages !== "number" ||
    !Number.isSafeInteger(page.totalPages)
  ) {
    throw new Error(
      "The dbt Semantic Layer returned incomplete metric catalog pagination.",
    );
  }
  return {
    status: "page",
    items: page.items.flatMap((item) => parseMetric(item) ?? []),
    totalItems: page.totalItems,
    totalPages: page.totalPages,
  };
}

async function fetchMetricCatalog(
  connectionId: string,
  environmentId: string,
): Promise<FetchedCatalog> {
  const signal = AbortSignal.timeout(CATALOG_FETCH_TIMEOUT_MS);
  const metrics: DbtLiveMetric[] = [];
  let totalItems = 0;
  try {
    for (let pageNum = 1; pageNum <= MAX_CATALOG_PAGES; pageNum += 1) {
      const page = await readMetricPage(
        connectionId,
        environmentId,
        pageNum,
        signal,
      );
      if (page.status === "empty-manifest") {
        return { status: "ready", metrics: [], totalItems: 0 };
      }
      metrics.push(...page.items);
      totalItems = page.totalItems;
      if (pageNum >= page.totalPages) {
        return { status: "ready", metrics, totalItems };
      }
    }
    return { status: "truncated", metrics, totalItems };
  } catch (error) {
    const message = error instanceof Error ? safeDbtMessage(error.message) : "";
    console.warn("[analytics] dbt metric catalog read failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      status: "failed",
      message: message || "The dbt metric catalog could not be read.",
    };
  }
}

function connectionCatalog(
  connectionId: string,
  environmentId: string,
): Promise<FetchedCatalog> {
  const key = `${connectionId}:${environmentId}`;
  const cached = catalogCache.get(key);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return Promise.resolve(cached.catalog);
  }
  // A recently expired catalog answers this chat while one refresh runs:
  // otherwise the first chat after a quiet spell waits on the fetch and,
  // past the prefetch budget, goes without metrics at all.
  const stale =
    cached && cached.expiresAt + CATALOG_STALE_MS > now
      ? Promise.resolve(cached.catalog)
      : null;
  const pending = pendingCatalogs.get(key);
  if (pending) return stale ?? pending;
  const started = fetchMetricCatalog(connectionId, environmentId)
    .then((catalog) => {
      if (pendingCatalogs.get(key) !== started) return catalog;
      // A failed refresh retires the expired catalog, so the next chat
      // reports the failure instead of an old catalog as current.
      if (catalog.status === "failed") catalogCache.delete(key);
      else {
        catalogCache.delete(key);
        if (catalogCache.size >= MAX_CACHED_CATALOGS) {
          const oldest = catalogCache.keys().next().value;
          if (oldest !== undefined) catalogCache.delete(oldest);
        }
        catalogCache.set(key, {
          expiresAt: Date.now() + CATALOG_TTL_MS,
          catalog,
        });
      }
      return catalog;
    })
    .finally(() => {
      if (pendingCatalogs.get(key) === started) pendingCatalogs.delete(key);
    });
  pendingCatalogs.set(key, started);
  return stale ?? started;
}

async function lookupDbtMetricCatalog(
  orgId: string | null,
): Promise<DbtMetricLookup> {
  try {
    const connections = await resolveWorkspaceConnectionsForApp({
      appId: ANALYTICS_APP_ID,
      provider: "dbt",
      includeDisabled: true,
    });
    if (connections.length === 0) return { status: "no-connection" };
    const tokenConfigured = await tokenConfiguredFor(orgId);
    if (tokenConfigured === null) {
      return {
        status: "unavailable",
        message: "The dbt token could not be checked.",
      };
    }
    const catalogs: Promise<DbtConnectionMetricCatalog>[] = [];
    for (const connection of connections) {
      const readiness = rowReadiness(connection, tokenConfigured);
      const summary = { id: connection.id, label: connection.label };
      if (readiness === "ready") {
        const environmentId = String(
          connection.config[DBT_ENVIRONMENT_CONFIG_KEY],
        ).trim();
        catalogs.push(
          connectionCatalog(connection.id, environmentId).then((catalog) => ({
            ...catalog,
            connection: summary,
          })),
        );
      } else if (!NOT_CONFIGURED.has(readiness)) {
        catalogs.push(
          Promise.resolve({
            status: "failed",
            message:
              dbtConnectionReadinessReason(readiness) ??
              "The dbt connection is not ready.",
            connection: summary,
          }),
        );
      }
    }
    if (catalogs.length === 0) return { status: "not-configured" };
    return { status: "loaded", catalogs: await Promise.all(catalogs) };
  } catch (error) {
    console.warn("[analytics] dbt metric catalog lookup failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      status: "unavailable",
      message: "The dbt connections could not be resolved.",
    };
  }
}

export async function loadDbtMetricCatalog(options: {
  orgId: string | null;
  waitUntil?: number;
  maxWaitMs?: number;
}): Promise<DbtMetricLookup> {
  const lookup = lookupDbtMetricCatalog(options.orgId);
  if (options.waitUntil === undefined && options.maxWaitMs === undefined) {
    return lookup;
  }
  const remaining = Math.min(
    options.waitUntil === undefined
      ? Number.POSITIVE_INFINITY
      : options.waitUntil - Date.now(),
    options.maxWaitMs ?? Number.POSITIVE_INFINITY,
  );
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const result = await Promise.race([
    lookup,
    new Promise<DbtMetricLookup>((resolve) => {
      timeout = setTimeout(
        () => resolve({ status: "pending" }),
        Math.max(0, remaining),
      );
    }),
  ]);
  clearTimeout(timeout);
  return result;
}

export interface DbtSemanticLayerFacts {
  metricName: string;
  metricType?: string;
  dimensions: string[];
  granularities: string[];
  connections: DbtCatalogConnection[];
}

export interface DbtRepositoryFacts {
  source?: string;
  sourcePath?: string;
  sourceRevision?: string;
  generatedAt?: string;
  stale: boolean;
}

type DictionaryEntry = Record<string, unknown>;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function union(values: string[][]): string[] {
  return [...new Set(values.flat())];
}

function repositoryMetricName(entry: DictionaryEntry): string | null {
  const metric = text(entry.metric);
  return entry.sourceIndex === true &&
    entry.sourceKind === "dbt" &&
    entry.entryType === "metric" &&
    metric.startsWith("metric:")
    ? metric.slice("metric:".length)
    : null;
}

export function withLiveDbtMetrics(
  entries: DictionaryEntry[],
  lookup: DbtMetricLookup | undefined,
): DictionaryEntry[] {
  if (lookup?.status !== "loaded") return entries;
  const live = new Map<
    string,
    {
      metric: DbtLiveMetric;
      facts: DbtLiveMetric[];
      connections: DbtCatalogConnection[];
    }
  >();
  for (const catalog of lookup.catalogs) {
    if (catalog.status === "failed") continue;
    for (const metric of catalog.metrics) {
      const existing = live.get(metric.name);
      if (existing) {
        existing.facts.push(metric);
        if (
          !existing.connections.some(({ id }) => id === catalog.connection.id)
        ) {
          existing.connections.push(catalog.connection);
        }
      } else {
        live.set(metric.name, {
          metric,
          facts: [metric],
          connections: [catalog.connection],
        });
      }
    }
  }
  if (live.size === 0) return entries;

  const merged: DictionaryEntry[] = [];
  for (const entry of entries) {
    const name = repositoryMetricName(entry);
    const match = name === null ? undefined : live.get(name);
    if (name === null || !match) {
      merged.push(entry);
      continue;
    }
    live.delete(name);
    merged.push(liveEntry(match, entry));
  }
  for (const match of live.values()) merged.push(liveEntry(match));
  return merged;
}

function liveEntry(
  match: {
    metric: DbtLiveMetric;
    facts: DbtLiveMetric[];
    connections: DbtCatalogConnection[];
  },
  repository?: DictionaryEntry,
): DictionaryEntry {
  const { metric } = match;
  const facts: DbtSemanticLayerFacts = {
    metricName: metric.name,
    ...(metric.type ? { metricType: metric.type } : {}),
    dimensions: union(match.facts.map((fact) => fact.dimensions)),
    granularities: union(match.facts.map((fact) => fact.granularities)),
    connections: match.connections,
  };
  const definition = [
    metric.description ?? `dbt Semantic Layer metric ${metric.name}`,
    ...(metric.type ? [`Type: ${metric.type}`] : []),
  ].join(". ");
  const base: DictionaryEntry = repository
    ? Object.fromEntries(
        Object.entries(repository).filter(
          ([key]) =>
            key !== "sourceIndex" &&
            key !== "approved" &&
            key !== "aiGenerated" &&
            !key.startsWith("sourceIndex"),
        ),
      )
    : {};
  return {
    ...base,
    id: repository ? text(repository.id) : `dbt-live-${metric.name}`,
    metric: metric.name,
    definition: metric.description
      ? definition
      : text(base.definition) || definition,
    source: "dbt Semantic Layer",
    action: "query-dbt-semantic-metric",
    sourceKind: "dbt",
    entryType: "metric",
    status: "active",
    ...(facts.dimensions.length ? { cuts: facts.dimensions.join(", ") } : {}),
    liveDbtMetric: true,
    dbtSemanticLayer: facts,
    ...(repository
      ? {
          dbtRepository: {
            ...(text(repository.source)
              ? { source: text(repository.source) }
              : {}),
            ...(text(repository.sourcePath)
              ? { sourcePath: text(repository.sourcePath) }
              : {}),
            ...(text(repository.sourceRevision)
              ? { sourceRevision: text(repository.sourceRevision) }
              : {}),
            ...(text(repository.sourceIndexGeneratedAt)
              ? { generatedAt: text(repository.sourceIndexGeneratedAt) }
              : {}),
            stale: repository.sourceIndexStale === true,
          } satisfies DbtRepositoryFacts,
        }
      : {}),
  };
}

const DBT_METRIC_DIRECTORY_LIMIT = 25;
const DBT_METRIC_SUMMARY_CHARS = 220;

export interface DbtMetricDirectoryEntry {
  name: string;
  type?: string;
  summary?: string;
}

function metricSummary(description: string | undefined): string | undefined {
  const paragraph = description
    ?.split(/\n\s*\n/)[0]
    ?.replace(/\s+/g, " ")
    .trim();
  if (!paragraph) return undefined;
  return paragraph.length > DBT_METRIC_SUMMARY_CHARS
    ? `${paragraph.slice(0, DBT_METRIC_SUMMARY_CHARS - 1)}…`
    : paragraph;
}

export function dbtMetricDirectory(
  lookup: DbtMetricLookup | undefined,
): DbtMetricDirectoryEntry[] | null {
  if (lookup?.status !== "loaded") return null;
  const byName = new Map<string, DbtLiveMetric>();
  for (const catalog of lookup.catalogs) {
    if (catalog.status === "failed") continue;
    for (const metric of catalog.metrics) {
      if (!byName.has(metric.name)) byName.set(metric.name, metric);
    }
  }
  if (byName.size === 0 || byName.size > DBT_METRIC_DIRECTORY_LIMIT) {
    return null;
  }
  return [...byName.values()]
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((metric) => {
      const summary = metricSummary(metric.description);
      return {
        name: metric.name,
        ...(metric.type ? { type: metric.type } : {}),
        ...(summary ? { summary } : {}),
      };
    });
}

export function summarizeDbtMetricLookup(lookup: DbtMetricLookup): {
  status:
    | "not-connected"
    | "not-configured"
    | "available"
    | "partial"
    | "unavailable"
    | "pending";
  liveMetricCount: number;
  connections: Array<
    DbtCatalogConnection & {
      status: "ready" | "truncated" | "failed";
      totalItems?: number;
      message?: string;
    }
  >;
  metrics?: DbtMetricDirectoryEntry[];
  message?: string;
} {
  if (lookup.status !== "loaded") {
    return {
      status:
        lookup.status === "no-connection" ? "not-connected" : lookup.status,
      liveMetricCount: 0,
      connections: [],
      ...(lookup.status === "unavailable" ? { message: lookup.message } : {}),
    };
  }
  const metrics = dbtMetricDirectory(lookup);
  return {
    status: dbtMetricLookupComplete(lookup) ? "available" : "partial",
    liveMetricCount: lookup.catalogs.reduce(
      (count, catalog) =>
        count + (catalog.status === "failed" ? 0 : catalog.metrics.length),
      0,
    ),
    ...(metrics ? { metrics } : {}),
    connections: lookup.catalogs.map((catalog) =>
      catalog.status === "failed"
        ? { ...catalog.connection, status: "failed", message: catalog.message }
        : {
            ...catalog.connection,
            status: catalog.status,
            totalItems: catalog.totalItems,
          },
    ),
  };
}
