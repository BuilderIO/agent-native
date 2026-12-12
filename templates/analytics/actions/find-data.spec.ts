import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  searchAnalyticsQueryCatalog: vi.fn(),
  getRequestOrgId: vi.fn(() => "org_test"),
  getRequestUserEmail: vi.fn(() => "admin@example.test"),
  loadDbtMetricCatalog: vi.fn(),
  loadDbtModelCatalog: vi.fn(async () => ({ status: "no-connection" })),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string, options?: { errorCode?: string }) => {
    throw Object.assign(new Error(message), options);
  },
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestOrgId: mocks.getRequestOrgId,
  getRequestUserEmail: mocks.getRequestUserEmail,
}));

vi.mock("../server/lib/analytics-query-catalog.js", () => ({
  searchAnalyticsQueryCatalog: mocks.searchAnalyticsQueryCatalog,
}));

vi.mock("../server/lib/dbt-metric-catalog.js", () => ({
  loadDbtMetricCatalog: mocks.loadDbtMetricCatalog,
}));

vi.mock("../server/lib/dbt-model-catalog.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/dbt-model-catalog.js")
  >()),
  loadDbtModelCatalog: mocks.loadDbtModelCatalog,
}));

const { default: action } = await import("./find-data");

const NO_SOURCE_MATCHES = {
  "dbt-semantic-layer": 0,
  "data-dictionary": 0,
  "saved-dashboards": 0,
  "source-index": 0,
};

describe("find-data scan coverage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns distinct scan counts and warns when the source index is incomplete", async () => {
    mocks.searchAnalyticsQueryCatalog.mockResolvedValueOnce({
      sourceMatches: NO_SOURCE_MATCHES,
      candidates: [],
      searched: 0,
      of: 0,
      truncated: false,
      nextPage: null,
      searchedDashboardCount: 0,
      dashboardSearchTruncated: false,
      dashboardDetailHydrationTruncated: false,
      dashboardPanelReferenceSearchStatus: "available",
      dashboardPanelReferenceSearchTruncated: false,
      dashboardPanelReferenceSearched: 0,
      dashboardPanelReferenceOf: 0,
      dashboardPanelReferenceNextPage: null,
      dashboardSearchStatus: "available",
      searchedDictionaryEntryCount: 0,
      dictionarySearchTruncated: false,
      dictionarySearchStatus: "available",
      sourceIndexStatus: "available",
      sourceIndexScanCoverage: {
        unsafeEntriesOmitted: 1,
        unsafeFieldsOmitted: 2,
        truncatedFields: 3,
        unresolvedTrackingCallSites: 4,
      },
    });

    const result = await action.run({ question: "workspace users" });

    expect(result).toMatchObject({
      sourceIndexScanCoverage: {
        unsafeEntriesOmitted: 1,
        unsafeFieldsOmitted: 2,
        truncatedFields: 3,
        unresolvedTrackingCallSites: 4,
      },
    });
    expect(result.guidance).toContain("1 entry was omitted by safety checks");
    expect(result.guidance).toContain("2 fields were omitted by safety checks");
    expect(result.guidance).toContain("3 fields were truncated");
    expect(result.guidance).toContain(
      "4 tracking call sites have unresolved event names",
    );
    expect(result.guidance).toContain(
      "Treat missing source-index matches as incomplete",
    );
    expect(result.guidance).toContain(
      "exclude aggregates and snapshots as member sources",
    );
    expect(result.guidance).toContain(
      "A related metric is a lead, not a substitute",
    );
    expect(result.guidance).toContain(
      "report the gap instead of using a nearby metric's value",
    );
  });

  it("keeps missing legacy scan counts unavailable instead of reporting zero", async () => {
    mocks.searchAnalyticsQueryCatalog.mockResolvedValueOnce({
      sourceMatches: NO_SOURCE_MATCHES,
      candidates: [],
      searched: 0,
      of: 0,
      truncated: false,
      nextPage: null,
      searchedDashboardCount: 0,
      dashboardSearchTruncated: false,
      dashboardDetailHydrationTruncated: false,
      dashboardPanelReferenceSearchStatus: "available",
      dashboardPanelReferenceSearchTruncated: false,
      dashboardPanelReferenceSearched: 0,
      dashboardPanelReferenceOf: 0,
      dashboardPanelReferenceNextPage: null,
      dashboardSearchStatus: "available",
      searchedDictionaryEntryCount: 0,
      dictionarySearchTruncated: false,
      dictionarySearchStatus: "available",
      sourceIndexStatus: "available",
      sourceIndexScanCoverage: {
        unsafeEntriesOmitted: null,
        unsafeFieldsOmitted: null,
        truncatedFields: null,
        unresolvedTrackingCallSites: null,
      },
    });

    const result = await action.run({ question: "workspace users" });

    expect(result.sourceIndexScanCoverage).toEqual({
      unsafeEntriesOmitted: null,
      unsafeFieldsOmitted: null,
      truncatedFields: null,
      unresolvedTrackingCallSites: null,
    });
    expect(result.guidance).toContain("coverage counts are unavailable");
    expect(result.guidance).not.toContain("0 entries were omitted");
  });

  it("reports unknown scan counts alongside positive counts", async () => {
    mocks.searchAnalyticsQueryCatalog.mockResolvedValueOnce({
      sourceMatches: NO_SOURCE_MATCHES,
      candidates: [],
      searched: 0,
      of: 0,
      truncated: false,
      nextPage: null,
      searchedDashboardCount: 0,
      dashboardSearchTruncated: false,
      dashboardDetailHydrationTruncated: false,
      dashboardPanelReferenceSearchStatus: "available",
      dashboardPanelReferenceSearchTruncated: false,
      dashboardPanelReferenceSearched: 0,
      dashboardPanelReferenceOf: 0,
      dashboardPanelReferenceNextPage: null,
      dashboardSearchStatus: "available",
      searchedDictionaryEntryCount: 0,
      dictionarySearchTruncated: false,
      dictionarySearchStatus: "available",
      sourceIndexStatus: "available",
      sourceIndexScanCoverage: {
        unsafeEntriesOmitted: 2,
        unsafeFieldsOmitted: 0,
        truncatedFields: 0,
        unresolvedTrackingCallSites: null,
      },
    });

    const result = await action.run({ question: "workspace users" });

    expect(result.guidance).toContain(
      "2 entries were omitted by safety checks",
    );
    expect(result.guidance).toContain("coverage counts are unavailable");
    expect(result.guidance).toContain(
      "Treat missing source-index matches as incomplete",
    );
  });

  it("bounds long dashboard SQL previews so the result stays parseable", async () => {
    const candidates = [
      ...Array.from({ length: 11 }, (_, index) => ({
        kind: "dashboard-panel",
        origin: "dashboard-template",
        score: 100 - index,
        matchedTerms: ["users"],
        dashboardId: `dashboard-${index}`,
        dashboardTitle: `Dashboard ${index}`,
        panelId: `panel-${index}`,
        panelTitle: `Panel ${index}`,
        query: `SELECT user_id FROM analytics_events ${"AND event_name = 'app_entered' ".repeat(500)}`,
        dashboardCertified: false,
      })),
      {
        kind: "dashboard-panel",
        origin: "dashboard-template",
        score: 1,
        matchedTerms: ["users"],
        dashboardId: "short-dashboard",
        dashboardTitle: "Short dashboard",
        panelId: "short-panel",
        panelTitle: "Short panel",
        query: "SELECT COUNT(*) FROM analytics_events",
        dashboardCertified: false,
      },
    ];
    mocks.searchAnalyticsQueryCatalog.mockResolvedValueOnce({
      sourceMatches: NO_SOURCE_MATCHES,
      candidates,
      searched: candidates.length,
      of: candidates.length,
      truncated: false,
      nextPage: null,
      sourceIndexStatus: "available",
      sourceIndexScanCoverage: null,
      sourceIndexFreshness: null,
      sourceIndexSourcesFreshness: null,
    });

    const result = await action.run({ question: "workspace users" });
    const returnedCandidates = result.results as Array<Record<string, unknown>>;

    expect(result.dashboardQueryPreviewsTruncated).toBe(true);
    expect(returnedCandidates.slice(0, 11)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          queryPreviewTruncated: true,
          queryPreview: expect.any(String),
        }),
      ]),
    );
    expect(returnedCandidates[0]?.queryPreview).toHaveLength(1_200);
    expect(returnedCandidates[0]).not.toHaveProperty("query");
    expect(returnedCandidates[11]?.query).toBe(
      "SELECT COUNT(*) FROM analytics_events",
    );
    expect(result.guidance).toContain("get-sql-dashboard");
    expect(result.guidance).toContain("dashboardId");
    expect(result.guidance).toContain("panelIds");
    expect(JSON.stringify(result).length).toBeLessThan(50_000);
  });

  it("warns when generated source-index references have aged past the refresh window", async () => {
    mocks.searchAnalyticsQueryCatalog.mockResolvedValueOnce({
      sourceMatches: NO_SOURCE_MATCHES,
      candidates: [],
      searched: 0,
      of: 0,
      truncated: false,
      nextPage: null,
      searchedDashboardCount: 0,
      dashboardSearchTruncated: false,
      dashboardDetailHydrationTruncated: false,
      dashboardPanelReferenceSearchStatus: "available",
      dashboardPanelReferenceSearchTruncated: false,
      dashboardPanelReferenceSearched: 0,
      dashboardPanelReferenceOf: 0,
      dashboardPanelReferenceNextPage: null,
      dashboardSearchStatus: "available",
      searchedDictionaryEntryCount: 0,
      dictionarySearchTruncated: false,
      dictionarySearchStatus: "available",
      sourceIndexStatus: "available",
      sourceIndexScanCoverage: null,
      sourceIndexFreshness: {
        ageDays: 104,
        staleAfterDays: 90,
        stale: true,
      },
      sourceIndexSourcesFreshness: {
        sourceCount: 3,
        unknownTimestampCount: 0,
        staleSourceCount: 1,
        fresh: false,
      },
    });

    const result = await action.run({ question: "workspace users" });

    expect(result.sourceIndexFreshness).toEqual({
      ageDays: 104,
      staleAfterDays: 90,
      stale: true,
    });
    expect(result.sourceIndexSourcesFreshness).toEqual({
      sourceCount: 3,
      unknownTimestampCount: 0,
      staleSourceCount: 1,
      fresh: false,
    });
    expect(result.guidance).toContain(
      "The generated source index is stale (104 days old; refresh threshold 90 days)",
    );
    expect(result.guidance).toContain("Use its entries only to discover leads");
    expect(result.guidance).toContain(
      "Per-source source-index freshness is stale or unknown",
    );
  });

  it("searches live dbt metrics and says when their catalog could not be read", async () => {
    const lookup = Promise.resolve({ status: "unavailable" });
    mocks.loadDbtMetricCatalog.mockReturnValueOnce(lookup);
    mocks.searchAnalyticsQueryCatalog.mockResolvedValueOnce({
      sourceMatches: NO_SOURCE_MATCHES,
      candidates: [],
      searched: 0,
      of: 0,
      truncated: true,
      nextPage: null,
      sourceIndexStatus: "available",
      dbtSemanticLayer: {
        status: "unavailable",
        liveMetricCount: 0,
        connections: [],
        message: "The dbt token could not be checked.",
      },
    });

    const result = await action.run({ question: "weekly active users" });

    expect(mocks.loadDbtMetricCatalog).toHaveBeenCalledWith({
      orgId: "org_test",
    });
    expect(mocks.searchAnalyticsQueryCatalog).toHaveBeenCalledWith(
      expect.objectContaining({ liveDbtMetrics: lookup }),
    );
    expect(result.dbtSemanticLayer).toMatchObject({ status: "unavailable" });
    expect(result.guidance).toContain(
      "The live dbt Semantic Layer metric catalog could not be read, so a dbt metric missing here may still exist.",
    );
  });

  it("tells the agent how to query a live dbt metric it returns", async () => {
    mocks.searchAnalyticsQueryCatalog.mockResolvedValueOnce({
      sourceMatches: { ...NO_SOURCE_MATCHES, "dbt-semantic-layer": 3 },
      candidates: [
        {
          kind: "data-dictionary",
          origin: "dbt-semantic-layer",
          metric: "weekly_active_users",
          dbtSemanticLayer: {
            metricName: "weekly_active_users",
            dimensions: ["metric_time"],
            granularities: ["WEEK"],
            connections: [{ id: "conn-prod", label: "Prod dbt" }],
          },
        },
      ],
      searched: 1,
      of: 1,
      truncated: false,
      nextPage: null,
      sourceIndexStatus: "available",
      dbtSemanticLayer: {
        status: "available",
        liveMetricCount: 1,
        metrics: [{ name: "weekly_active_users", type: "CUMULATIVE" }],
        connections: [
          {
            id: "conn-prod",
            label: "Prod dbt",
            status: "ready",
            totalItems: 1,
          },
        ],
      },
    });

    const result = await action.run({ question: "weekly active users" });

    expect(result.results[0]).toMatchObject({
      origin: "dbt-semantic-layer",
      dbtSemanticLayer: { metricName: "weekly_active_users" },
    });
    expect(result.sources).toContainEqual(
      expect.objectContaining({
        source: "dbt-semantic-layer",
        status: "available",
        matched: 3,
        returned: 1,
      }),
    );
    expect(result.guidance).toContain(
      "`dbtSemanticLayer.metrics` lists every live metric",
    );
    expect(result.guidance).toContain(
      "query one with `query-dbt-semantic-metric`, passing its exact `metricName` and a listed connection id as `connectionId`",
    );
  });

  it("returns deployed dbt models that match and says when their catalog is still loading", async () => {
    const searchResult = {
      sourceMatches: NO_SOURCE_MATCHES,
      candidates: [],
      searched: 0,
      of: 0,
      truncated: false,
      nextPage: null,
      sourceIndexStatus: "available",
    };
    mocks.searchAnalyticsQueryCatalog.mockResolvedValue(searchResult);
    mocks.loadDbtModelCatalog.mockResolvedValueOnce({
      status: "loaded",
      catalogs: [
        {
          status: "ready",
          connection: { id: "conn-prod", label: "Prod dbt" },
          models: [
            {
              uniqueId: "model.shop.fct_orders",
              name: "fct_orders",
              relation: "analytics.marts.fct_orders",
              columns: [{ name: "order_total", description: "Order value" }],
            },
            {
              uniqueId: "model.shop.dim_users",
              name: "dim_users",
              columns: [],
            },
          ],
        },
      ],
    });

    const found = await action.run({ question: "orders by week" });

    // oracle-change: the catalog now runs uncapped beside the search, and
    // find-data bounds how long it waits past the search instead.
    expect(mocks.loadDbtModelCatalog).toHaveBeenCalledWith({
      orgId: "org_test",
    });
    expect(found.dbtModels).toMatchObject({
      status: "available",
      modelCount: 2,
      matches: [
        {
          name: "fct_orders",
          relation: "analytics.marts.fct_orders",
          matchedColumns: [{ name: "order_total" }],
        },
      ],
    });
    expect(found.dbtModels.matches).toHaveLength(1);
    expect(found.guidance).toContain(
      "`dbtModels.matches` are deployed dbt models",
    );

    mocks.loadDbtModelCatalog.mockResolvedValueOnce({ status: "pending" });
    const loading = await action.run({ question: "orders by week" });

    expect(loading.dbtModels).toMatchObject({ status: "pending", matches: [] });

    // A catalog still reading after the search returns as pending.
    mocks.loadDbtModelCatalog.mockReturnValueOnce(new Promise(() => {}));
    const slow = await action.run({ question: "orders by week" });
    expect(slow.dbtModels).toMatchObject({ status: "pending", matches: [] });
    expect(loading.guidance).toContain(
      "The dbt model catalog was still loading, so a dbt model missing here may still exist",
    );
  });
});
