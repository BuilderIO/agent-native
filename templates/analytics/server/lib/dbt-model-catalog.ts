import { dbtCloudHosts } from "@agent-native/core/provider-api";
import { resolveWorkspaceConnectionsForApp } from "@agent-native/core/workspace-connections";

import {
  DBT_BASE_URL_CONFIG_KEY,
  DBT_ENVIRONMENT_CONFIG_KEY,
  dbtConnectionReadinessReason,
  safeDbtMessage,
  type DbtConnectionReadiness,
} from "./dbt-connection.js";
import type { DbtCatalogConnection } from "./dbt-metric-catalog.js";
import { dbtTokenState, rowReadiness } from "./dbt-readiness.js";
import { executeProviderApiRequest } from "./provider-api.js";
import { ANALYTICS_APP_ID } from "./provider-credentials.js";

const CATALOG_TTL_MS = 10 * 60_000;
// A failed read is remembered briefly so an outage does not refetch on every search.
const FAILED_CATALOG_TTL_MS = 60_000;
const CATALOG_FETCH_TIMEOUT_MS = 30_000;
const CATALOG_PAGE_TIMEOUT_MS = 10_000;
const PAGE_SIZE = 100;
// A page over the response cap is asked again this many times smaller.
const PAGE_SHRINK_FACTOR = 4;
const MIN_PAGE_SIZE = 5;
const MAX_CATALOG_PAGES = 40;
const MAX_CACHED_CATALOGS = 32;
const MAX_DESCRIPTION_CHARS = 600;
const MAX_COLUMN_DESCRIPTION_CHARS = 200;
const MAX_COLUMNS_PER_MODEL = 1_000;
const MAX_MATCHES = 6;
const MAX_MATCHED_COLUMNS = 8;

// The Discovery API reads the environment's applied (deployed) state.
const LIST_MODELS = `query AnalyticsModelCatalog($environmentId: BigInt!, $first: Int!, $after: String) {
  environment(id: $environmentId) {
    applied {
      models(first: $first, after: $after) {
        edges { node { uniqueId name description database schema alias catalog { columns { name description type } } } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}`;

const NOT_CONFIGURED = new Set<DbtConnectionReadiness>([
  "not_connected",
  "token_missing",
  "environment_missing",
  "disabled",
]);

const STOP_WORDS = new Set(
  "the and for with from into what which who how many much per are was were does did show give list our over".split(
    " ",
  ),
);

export interface DbtModelColumn {
  name: string;
  description?: string;
  type?: string;
}

export interface DbtModel {
  uniqueId: string;
  name: string;
  description?: string;
  relation?: string;
  columns: DbtModelColumn[];
  /** Set when columns past MAX_COLUMNS_PER_MODEL were dropped. */
  columnsTruncated?: true;
}

type FetchedCatalog =
  | { status: "ready" | "truncated"; models: DbtModel[] }
  | { status: "failed"; message: string };

export type DbtConnectionModelCatalog = FetchedCatalog & {
  connection: DbtCatalogConnection;
};

export type DbtModelLookup =
  | { status: "no-connection" }
  | { status: "not-configured"; catalogs: DbtConnectionModelCatalog[] }
  | { status: "unavailable"; message: string }
  | { status: "pending" }
  | { status: "loaded"; catalogs: DbtConnectionModelCatalog[] };

const catalogCache = new Map<
  string,
  { expiresAt: number; catalog: FetchedCatalog }
>();
const pendingCatalogs = new Map<string, Promise<FetchedCatalog>>();

export function clearDbtModelCatalogCache(): void {
  catalogCache.clear();
  pendingCatalogs.clear();
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, max = Number.POSITIVE_INFINITY): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max)
    : "";
}

function parseModel(value: unknown): DbtModel | null {
  const node = record(record(value).node);
  const uniqueId = text(node.uniqueId);
  const name = text(node.name);
  if (!uniqueId || !name) return null;
  // Only a fully qualified name is a table the agent can query.
  const parts = [node.database, node.schema, node.alias || node.name].map(
    (part) => text(part),
  );
  const relation = parts.every(Boolean) ? parts.join(".") : "";
  const description = text(node.description, MAX_DESCRIPTION_CHARS);
  const rawColumns = Array.isArray(record(node.catalog).columns)
    ? (record(node.catalog).columns as unknown[])
    : [];
  const columns = rawColumns
    .slice(0, MAX_COLUMNS_PER_MODEL)
    .flatMap((column): DbtModelColumn[] => {
      const item = record(column);
      const columnName = text(item.name);
      if (!columnName) return [];
      const columnDescription = text(
        item.description,
        MAX_COLUMN_DESCRIPTION_CHARS,
      );
      const type = text(item.type);
      return [
        {
          name: columnName,
          ...(columnDescription ? { description: columnDescription } : {}),
          ...(type ? { type } : {}),
        },
      ];
    });
  return {
    uniqueId,
    name,
    ...(description ? { description } : {}),
    ...(relation ? { relation } : {}),
    columns,
    ...(rawColumns.length > MAX_COLUMNS_PER_MODEL
      ? { columnsTruncated: true as const }
      : {}),
  };
}

async function readModelPage(
  connectionId: string,
  discoveryUrl: string,
  environmentId: string,
  after: string | null,
  first: number,
  signal: AbortSignal,
): Promise<
  | { status: "page"; models: DbtModel[]; endCursor: string | null }
  | { status: "too-large" }
> {
  const result = record(
    await executeProviderApiRequest({
      provider: "dbt",
      method: "POST",
      path: discoveryUrl,
      body: {
        query: LIST_MODELS,
        variables: { environmentId, first, after },
      },
      connectionId,
      timeoutMs: CATALOG_PAGE_TIMEOUT_MS,
      maxBytes: 4 * 1024 * 1024,
      signal,
    }),
  );
  const response = record(result.response);
  const body = record(response.json);
  const errors = (Array.isArray(body.errors) ? body.errors : [])
    .map((error) => record(error).message)
    .filter((message): message is string => typeof message === "string");
  if (response.ok !== true) {
    throw new Error(
      `The dbt Discovery API request failed${typeof response.status === "number" ? ` with HTTP ${response.status}` : ""}${errors.length ? `: ${safeDbtMessage(errors.join("; "))}` : ""}.`,
    );
  }
  if (response.truncated === true) return { status: "too-large" };
  if (errors.length) {
    throw new Error(
      `The dbt Discovery API returned a GraphQL error: ${safeDbtMessage(errors.join("; "))}`,
    );
  }
  const models = record(
    record(record(record(body.data).environment).applied).models,
  );
  const pageInfo = record(models.pageInfo);
  if (
    !Array.isArray(models.edges) ||
    typeof pageInfo.hasNextPage !== "boolean"
  ) {
    throw new Error("The dbt Discovery API returned an incomplete model page.");
  }
  const endCursor = text(pageInfo.endCursor);
  if (pageInfo.hasNextPage && !endCursor) {
    throw new Error(
      "The dbt Discovery API reported more models without a cursor.",
    );
  }
  return {
    status: "page",
    models: models.edges.flatMap((edge) => parseModel(edge) ?? []),
    endCursor: pageInfo.hasNextPage ? endCursor : null,
  };
}

async function fetchModelCatalog(
  connectionId: string,
  discoveryUrl: string,
  environmentId: string,
): Promise<FetchedCatalog> {
  const signal = AbortSignal.timeout(CATALOG_FETCH_TIMEOUT_MS);
  const models: DbtModel[] = [];
  let after: string | null = null;
  let first = PAGE_SIZE;
  let pages = 0;
  try {
    // Smaller retries of one page do not count as pages, so they cannot shrink
    // the catalog cap; the shared deadline bounds them.
    while (pages < MAX_CATALOG_PAGES) {
      const next = await readModelPage(
        connectionId,
        discoveryUrl,
        environmentId,
        after,
        first,
        signal,
      );
      if (next.status === "too-large") {
        // Heavily documented models can overflow a page; what was read stays.
        if (first <= MIN_PAGE_SIZE) return { status: "truncated", models };
        first = Math.max(MIN_PAGE_SIZE, Math.floor(first / PAGE_SHRINK_FACTOR));
        continue;
      }
      models.push(...next.models);
      pages += 1;
      if (next.endCursor === null) return { status: "ready", models };
      after = next.endCursor;
      first = PAGE_SIZE;
    }
    return { status: "truncated", models };
  } catch (error) {
    // Past the shared deadline, the pages already read are a partial catalog.
    if (signal.aborted && models.length > 0) {
      return { status: "truncated", models };
    }
    const message = error instanceof Error ? safeDbtMessage(error.message) : "";
    console.warn("[analytics] dbt model catalog read failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      status: "failed",
      message: message || "The dbt model catalog could not be read.",
    };
  }
}

function connectionCatalog(
  connectionId: string,
  discoveryUrl: string,
  environmentId: string,
  tokenVersion: string,
): Promise<FetchedCatalog> {
  // A replaced token may see less, so nothing read with the old one is reused.
  const key = `${connectionId}:${discoveryUrl}:${environmentId}:${tokenVersion}`;
  const cached = catalogCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.catalog);
  }
  const pending = pendingCatalogs.get(key);
  if (pending) return pending;
  const started = fetchModelCatalog(connectionId, discoveryUrl, environmentId)
    .then((catalog) => {
      if (pendingCatalogs.get(key) !== started) return catalog;
      catalogCache.delete(key);
      if (catalogCache.size >= MAX_CACHED_CATALOGS) {
        const oldest = catalogCache.keys().next().value;
        if (oldest !== undefined) catalogCache.delete(oldest);
      }
      catalogCache.set(key, {
        expiresAt:
          Date.now() +
          (catalog.status === "failed"
            ? FAILED_CATALOG_TTL_MS
            : CATALOG_TTL_MS),
        catalog,
      });
      return catalog;
    })
    .finally(() => {
      if (pendingCatalogs.get(key) === started) pendingCatalogs.delete(key);
    });
  pendingCatalogs.set(key, started);
  return started;
}

async function lookupDbtModelCatalog(
  orgId: string | null,
): Promise<DbtModelLookup> {
  try {
    const connections = await resolveWorkspaceConnectionsForApp({
      appId: ANALYTICS_APP_ID,
      provider: "dbt",
      includeDisabled: true,
    });
    if (connections.length === 0) return { status: "no-connection" };
    const token = await dbtTokenState(orgId);
    if (token.status === "unknown") {
      return {
        status: "unavailable",
        message: "The dbt token could not be checked.",
      };
    }
    const tokenVersion = token.status === "saved" ? token.version : null;
    const catalogs: Promise<DbtConnectionModelCatalog>[] = [];
    const skipped: DbtConnectionModelCatalog[] = [];
    for (const connection of connections) {
      const readiness = rowReadiness(connection, tokenVersion !== null);
      const summary = { id: connection.id, label: connection.label };
      if (readiness === "ready" && tokenVersion !== null) {
        const hosts = dbtCloudHosts(connection.config[DBT_BASE_URL_CONFIG_KEY]);
        if (!hosts) {
          catalogs.push(
            Promise.resolve({
              status: "failed",
              message:
                "The saved Semantic Layer URL does not name a dbt Cloud account host, so dbt models could not be read.",
              connection: summary,
            }),
          );
          continue;
        }
        const environmentId = String(
          connection.config[DBT_ENVIRONMENT_CONFIG_KEY],
        ).trim();
        catalogs.push(
          connectionCatalog(
            connection.id,
            hosts.discoveryUrl,
            environmentId,
            tokenVersion,
          ).then((catalog) => ({ ...catalog, connection: summary })),
        );
      } else {
        const unread: DbtConnectionModelCatalog = {
          status: "failed",
          message:
            dbtConnectionReadinessReason(readiness) ??
            "The dbt connection is not ready.",
          connection: summary,
        };
        if (NOT_CONFIGURED.has(readiness)) skipped.push(unread);
        else catalogs.push(Promise.resolve(unread));
      }
    }
    // Every row is unready: their reasons say what setup is missing.
    if (catalogs.length === 0) {
      return { status: "not-configured", catalogs: skipped };
    }
    // Unconfigured rows beside a read one were not searched, so they count
    // against coverage instead of disappearing.
    return {
      status: "loaded",
      catalogs: [...(await Promise.all(catalogs)), ...skipped],
    };
  } catch (error) {
    console.warn("[analytics] dbt model catalog lookup failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      status: "unavailable",
      message: "The dbt connections could not be resolved.",
    };
  }
}

/**
 * The organization's deployed dbt models, read from each ready connection's
 * Discovery API. Past `maxWaitMs` the read keeps filling the cache in the
 * background and this resolves `pending`, never an empty catalog.
 */
export async function loadDbtModelCatalog(options: {
  orgId: string | null;
  maxWaitMs?: number;
}): Promise<DbtModelLookup> {
  const lookup = lookupDbtModelCatalog(options.orgId);
  if (options.maxWaitMs === undefined) return lookup;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const result = await Promise.race([
    lookup,
    new Promise<DbtModelLookup>((resolve) => {
      timeout = setTimeout(
        () => resolve({ status: "pending" }),
        Math.max(0, options.maxWaitMs ?? 0),
      );
    }),
  ]);
  clearTimeout(timeout);
  return result;
}

function searchTerms(question: string): string[] {
  return [
    ...new Set(
      question
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((term) => term.length >= 3 && !STOP_WORDS.has(term))
        // "orders" should find `fct_order_items`.
        .map((term) =>
          term.length > 4 && term.endsWith("s") ? term.slice(0, -1) : term,
        ),
    ),
  ];
}

function hits(haystack: string | undefined, terms: string[]): number {
  if (!haystack) return 0;
  const value = haystack.toLowerCase();
  return terms.filter((term) => value.includes(term)).length;
}

export interface DbtModelMatch {
  uniqueId: string;
  name: string;
  description?: string;
  relation?: string;
  columnCount: number;
  columnsTruncated?: true;
  matchedColumns: DbtModelColumn[];
  connection: DbtCatalogConnection;
}

export interface DbtModelSearch {
  status:
    | "not-connected"
    | "not-configured"
    | "available"
    | "partial"
    | "unavailable"
    | "pending";
  message?: string;
  modelCount: number;
  matches: DbtModelMatch[];
  connections: Array<
    DbtCatalogConnection & {
      status: "ready" | "truncated" | "failed";
      message?: string;
    }
  >;
}

/** Ranks deployed dbt models against a question by name, description, and columns. */
export function searchDbtModels(
  lookup: DbtModelLookup,
  question: string,
): DbtModelSearch {
  switch (lookup.status) {
    case "no-connection":
      return {
        status: "not-connected",
        modelCount: 0,
        matches: [],
        connections: [],
      };
    case "not-configured":
      return {
        status: "not-configured",
        modelCount: 0,
        matches: [],
        connections: catalogConnections(lookup.catalogs),
      };
    case "pending":
      return {
        status: "pending",
        modelCount: 0,
        matches: [],
        connections: [],
      };
    case "unavailable":
      return {
        status: "unavailable",
        message: lookup.message,
        modelCount: 0,
        matches: [],
        connections: [],
      };
    case "loaded":
      break;
  }
  const terms = searchTerms(question);
  // Environments can deploy the same model with different schemas or columns,
  // so each connection's copy stays its own result.
  const models = lookup.catalogs.flatMap((catalog) =>
    catalog.status === "failed"
      ? []
      : catalog.models.map((model) => ({
          model,
          connection: catalog.connection,
        })),
  );
  const scored = models.flatMap(({ model, connection }) => {
    const matchedColumns = model.columns.filter(
      (column) => hits(`${column.name} ${column.description ?? ""}`, terms) > 0,
    );
    const score =
      hits(model.name, terms) * 4 +
      hits(model.relation, terms) * 2 +
      hits(model.description, terms) * 2 +
      Math.min(matchedColumns.length, 4);
    if (score === 0) return [];
    return [{ model, connection, matchedColumns, score }];
  });
  scored.sort(
    (left, right) =>
      right.score - left.score ||
      left.model.name.localeCompare(right.model.name),
  );
  const failedOrTruncated =
    lookup.catalogs.some((catalog) => catalog.status !== "ready") ||
    models.some(({ model }) => model.columnsTruncated);
  const allFailed = lookup.catalogs.every(
    (catalog) => catalog.status === "failed",
  );
  return {
    status: allFailed
      ? "unavailable"
      : failedOrTruncated
        ? "partial"
        : "available",
    modelCount: models.length,
    matches: scored
      .slice(0, MAX_MATCHES)
      .map(({ model, connection, matchedColumns }) => ({
        uniqueId: model.uniqueId,
        name: model.name,
        ...(model.description ? { description: model.description } : {}),
        ...(model.relation ? { relation: model.relation } : {}),
        columnCount: model.columns.length,
        ...(model.columnsTruncated ? { columnsTruncated: true as const } : {}),
        matchedColumns: matchedColumns.slice(0, MAX_MATCHED_COLUMNS),
        connection,
      })),
    connections: catalogConnections(lookup.catalogs),
  };
}

function catalogConnections(
  catalogs: DbtConnectionModelCatalog[],
): DbtModelSearch["connections"] {
  return catalogs.map((catalog) => ({
    ...catalog.connection,
    status: catalog.status,
    ...(catalog.status === "failed" ? { message: catalog.message } : {}),
  }));
}
