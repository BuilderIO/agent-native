import { defineAction, fail } from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import {
  searchAnalyticsQueryCatalog,
  type DbtSemanticLayerSearchStatus,
} from "../server/lib/analytics-query-catalog.js";
import {
  ANALYTICS_REFERENCE_SOURCES,
  countBySource,
  type AnalyticsReferenceSource,
} from "../server/lib/analytics-sources.js";
import { loadDbtMetricCatalog } from "../server/lib/dbt-metric-catalog.js";
import {
  loadDbtModelCatalog,
  searchDbtModels,
  type DbtModelLookup,
  type DbtModelSearch,
} from "../server/lib/dbt-model-catalog.js";
import type {
  SourceIndexFreshness,
  SourceIndexScanCoverage,
  SourceIndexSourcesFreshness,
} from "../server/lib/source-index-store.js";

const MAX_DASHBOARD_QUERY_PREVIEW_CHARS = 1_200;
// How long the model catalog may run past the rest of the search. A cold
// Discovery read keeps filling its cache after this; later calls hit it.
const DBT_MODEL_GRACE_MS = 300;

async function withinGrace(
  lookup: Promise<DbtModelLookup>,
  graceMs: number,
): Promise<DbtModelLookup> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pending = new Promise<DbtModelLookup>((resolve) => {
    timer = setTimeout(() => resolve({ status: "pending" }), graceMs);
  });
  try {
    return await Promise.race([lookup, pending]);
  } finally {
    clearTimeout(timer);
  }
}

function compactDashboardQuery(candidate: unknown): {
  candidate: unknown;
  truncated: boolean;
} {
  if (
    candidate === null ||
    typeof candidate !== "object" ||
    Array.isArray(candidate) ||
    (candidate as { kind?: unknown }).kind !== "dashboard-panel" ||
    !("query" in candidate)
  ) {
    return { candidate, truncated: false };
  }

  const { query, ...metadata } = candidate as Record<string, unknown>;
  const queryText =
    typeof query === "string" ? query : JSON.stringify(query ?? "");
  if (queryText.length <= MAX_DASHBOARD_QUERY_PREVIEW_CHARS) {
    return { candidate, truncated: false };
  }

  return {
    candidate: {
      ...metadata,
      queryPreview: queryText.slice(0, MAX_DASHBOARD_QUERY_PREVIEW_CHARS),
      queryPreviewTruncated: true,
    },
    truncated: true,
  };
}

function countLabel(
  count: number,
  singular: string,
  plural = `${singular}s`,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function sourceIndexScanGuidance(
  status: "not-configured" | "unavailable" | "invalid" | "available",
  coverage: SourceIndexScanCoverage | null,
): string {
  if (status !== "available" || !coverage) return "";
  const messages = [
    coverage.unsafeEntriesOmitted !== null && coverage.unsafeEntriesOmitted > 0
      ? `${countLabel(coverage.unsafeEntriesOmitted, "entry", "entries")} ${coverage.unsafeEntriesOmitted === 1 ? "was" : "were"} omitted by safety checks`
      : "",
    coverage.unsafeFieldsOmitted !== null && coverage.unsafeFieldsOmitted > 0
      ? `${countLabel(coverage.unsafeFieldsOmitted, "field")} ${coverage.unsafeFieldsOmitted === 1 ? "was" : "were"} omitted by safety checks`
      : "",
    coverage.truncatedFields !== null && coverage.truncatedFields > 0
      ? `${countLabel(coverage.truncatedFields, "field")} ${coverage.truncatedFields === 1 ? "was" : "were"} truncated`
      : "",
    coverage.unresolvedTrackingCallSites !== null &&
    coverage.unresolvedTrackingCallSites > 0
      ? `${countLabel(coverage.unresolvedTrackingCallSites, "tracking call site")} ${coverage.unresolvedTrackingCallSites === 1 ? "has" : "have"} unresolved event names`
      : "",
  ].filter(Boolean);
  if (Object.values(coverage).some((count) => count === null)) {
    messages.push(
      "Some source-index scan coverage counts are unavailable for this revision. Treat absence from generated references as unknown and verify with schema or source metadata.",
    );
  }
  if (messages.length > 0) {
    return `Source-index scan coverage: ${messages.join("; ")}. Treat missing source-index matches as incomplete and verify with schema or source metadata.`;
  }
  return "";
}

function sourceIndexFreshnessGuidance(
  status: "not-configured" | "unavailable" | "invalid" | "available",
  freshness: SourceIndexFreshness | null,
): string {
  if (status !== "available" || !freshness?.stale) return "";
  return `The generated source index is stale (${freshness.ageDays} days old; refresh threshold ${freshness.staleAfterDays} days). Use its entries only to discover leads; do not treat its definitions, grain, joins, or omissions as current. Verify current schema and owner-approved definitions before querying.`;
}

function sourceIndexSourcesFreshnessGuidance(
  status: "not-configured" | "unavailable" | "invalid" | "available",
  freshness: SourceIndexSourcesFreshness | null,
): string {
  if (status !== "available") return "";
  if (
    freshness?.fresh === true &&
    freshness.sourceCount > 0 &&
    freshness.unknownTimestampCount === 0 &&
    freshness.staleSourceCount === 0
  ) {
    return "";
  }
  return "Per-source source-index freshness is stale or unknown. Treat missing references as inconclusive and verify current schema or source metadata before reporting that no matching source exists.";
}

function dbtSemanticLayerGuidance(
  lookup: DbtSemanticLayerSearchStatus | null,
): string {
  switch (lookup?.status) {
    case "available":
      return lookup.liveMetricCount > 0
        ? `Results with \`dbtSemanticLayer\` are live dbt Semantic Layer metrics: query one with \`query-dbt-semantic-metric\`, passing its exact \`metricName\` and a listed connection id as \`connectionId\`.${lookup.metrics ? " `dbtSemanticLayer.metrics` lists every live metric; choose one by meaning even when the search terms did not match it." : ""}`
        : "";
    case "partial":
      return "Some dbt Semantic Layer metric catalogs could not be read in full (see `dbtSemanticLayer.connections`), so a dbt metric missing here may still exist.";
    case "unavailable":
      return "The live dbt Semantic Layer metric catalog could not be read, so a dbt metric missing here may still exist.";
    case "pending":
      return "The live dbt Semantic Layer metric catalog was still loading, so a dbt metric missing here may still exist.";
    case "not-connected":
    case "not-configured":
    case undefined:
      return "";
  }
}

function dbtModelGuidance(search: DbtModelSearch): string {
  const missing = "so a dbt model missing here may still exist";
  switch (search.status) {
    case "available":
    case "partial":
      return [
        search.matches.length > 0
          ? "`dbtModels.matches` are deployed dbt models whose name, description, or columns match, read live from the dbt Discovery API. `relation` is the warehouse table and the descriptions are owner-written. Models are tables, not owner-defined metrics, so they never replace a matching dbt metric. For lineage or a model's full columns, use the dbt MCP tools when they are listed."
          : "",
        search.status === "partial"
          ? `Some dbt model catalogs could not be read in full (see \`dbtModels.connections\`), ${missing}.`
          : "",
      ]
        .filter(Boolean)
        .join(" ");
    case "unavailable":
      return `The dbt model catalog could not be read, ${missing}.`;
    case "pending":
      return `The dbt model catalog was still loading, ${missing}; search again shortly.`;
    case "not-configured":
      return search.connections.length > 0
        ? "No dbt connection is ready to read models; `dbtModels.connections` says what setup each is missing."
        : "";
    case "not-connected":
      return "";
  }
}

export default defineAction({
  description:
    "Find definitions, dashboard SQL previews, source-index references, live dbt Semantic Layer metrics and dbt models (`dbtModels`). Returns `sources` (role and match count per source), ranked metadata, freshness and coverage, not live values. For full panel SQL, call `get-sql-dashboard` with `id` set to the result's dashboardId and `panelIds` containing its panelId. dbt-sourced metrics are owner-defined: query them with `query-dbt-semantic-metric` before warehouse SQL. For rosters, use row-grain sources over aggregates. Stale generated entries are hints; use `search-bigquery-schema` for columns or partitions, then query live before reporting.",
  schema: z.object({
    question: z
      .string()
      .trim()
      .min(2)
      .describe("The metric, event, entity, or data question"),
    limit: z.number().int().min(1).max(12).optional().default(8),
    nextPage: z.string().max(64).optional().describe("Previous-page cursor"),
  }),
  readOnly: true,
  mcpTool: true,
  run: async ({ question, limit, nextPage }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("An authenticated user is required to search Analytics data.", {
        errorCode: "authentication_required",
        statusCode: 401,
      });
    }
    const orgId = getRequestOrgId() || null;
    // Runs beside the search, so it only adds time when it outlasts it.
    const dbtModels = loadDbtModelCatalog({ orgId });
    const result = await searchAnalyticsQueryCatalog({
      search: question,
      limit,
      nextPage,
      email,
      orgId,
      liveDbtMetrics: loadDbtMetricCatalog({ orgId }),
    });
    const modelSearch = searchDbtModels(
      await withinGrace(dbtModels, DBT_MODEL_GRACE_MS),
      question,
    );
    const { candidates, sourceMatches, ...paginationAndCoverage } = result;
    const returned = countBySource(candidates);
    const sourceStatus: Record<AnalyticsReferenceSource, string> = {
      "dbt-semantic-layer": result.dbtSemanticLayer?.status ?? "not-connected",
      "data-dictionary": result.dictionarySearchStatus,
      "saved-dashboards": result.dashboardSearchStatus,
      "source-index": result.sourceIndexStatus,
    };
    const sources = ANALYTICS_REFERENCE_SOURCES.map(({ source, about }) => ({
      source,
      about,
      status: sourceStatus[source],
      matched: sourceMatches[source],
      returned: returned[source],
    }));
    const compactedCandidates = candidates.map(compactDashboardQuery);
    const dashboardQueryPreviewsTruncated = compactedCandidates.some(
      ({ truncated }) => truncated,
    );
    const sourceIndexGuidance =
      result.sourceIndexStatus === "not-configured"
        ? "The generated source index is not configured, so absence from these references is not evidence that a warehouse relation does not exist. Use search-bigquery-schema for connected BigQuery schemas."
        : result.sourceIndexStatus === "invalid" ||
            result.sourceIndexStatus === "unavailable"
          ? "The generated source index could not be read, so treat these references as incomplete and verify with search-bigquery-schema."
          : "";
    const scanGuidance = sourceIndexScanGuidance(
      result.sourceIndexStatus,
      result.sourceIndexScanCoverage,
    );
    const freshnessGuidance = sourceIndexFreshnessGuidance(
      result.sourceIndexStatus,
      result.sourceIndexFreshness,
    );
    const sourceFreshnessGuidance = sourceIndexSourcesFreshnessGuidance(
      result.sourceIndexStatus,
      result.sourceIndexSourcesFreshness,
    );
    return {
      question,
      sources,
      results: compactedCandidates.map(({ candidate }) => candidate),
      ...(dashboardQueryPreviewsTruncated
        ? { dashboardQueryPreviewsTruncated: true }
        : {}),
      ...paginationAndCoverage,
      dbtModels: modelSearch,
      resultType: "reference-metadata",
      guidance: [
        "Use each source as its `sources[].about` describes. A related metric is a lead, not a substitute: match the requested measure, population, and grain exactly. If no exact definition is found, verify an authoritative schema or semantic metric and report the gap instead of using a nearby metric's value. Verify source scope, live schema, partitions, and current values before answering. For rosters, exclude aggregates and snapshots as member sources. An empty result does not establish that a row-grain source is absent: check index coverage and live schema first, then scope any absence claim to the source and schema you actually checked. If truncated is true and nextPage is present, continue with that cursor; if truncated is true and nextPage is null, refine the search or use an explicit dashboard/schema search because a source cap was reached.",
        result.dashboardPanelReferenceNextPage
          ? "Dashboard panel references have a separate continuation cursor. Pass dashboardPanelReferenceNextPage to search-dashboard-references; it is not the find-data nextPage cursor."
          : "",
        dashboardQueryPreviewsTruncated
          ? "Some dashboard SQL previews were shortened to keep the result readable. Call `get-sql-dashboard` with `id` set to the matching dashboardId and `panelIds` containing the panelId before relying on the full query."
          : "",
        sourceIndexGuidance,
        dbtSemanticLayerGuidance(result.dbtSemanticLayer),
        dbtModelGuidance(modelSearch),
        scanGuidance,
        freshnessGuidance,
        sourceFreshnessGuidance,
      ]
        .filter(Boolean)
        .join(" "),
    };
  },
});
