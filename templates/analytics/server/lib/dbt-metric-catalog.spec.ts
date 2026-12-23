import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveWorkspaceConnectionsForApp: vi.fn(),
  executeProviderApiRequest: vi.fn(),
  hasAppSecret: vi.fn(),
}));

vi.mock("@agent-native/core/workspace-connections", () => ({
  resolveWorkspaceConnectionsForApp: mocks.resolveWorkspaceConnectionsForApp,
}));
vi.mock("./provider-api.js", () => ({
  executeProviderApiRequest: mocks.executeProviderApiRequest,
}));
vi.mock("./provider-credentials.js", () => ({ ANALYTICS_APP_ID: "analytics" }));
vi.mock("@agent-native/core/secrets", () => ({
  hasAppSecret: mocks.hasAppSecret,
}));

import {
  clearDbtMetricCatalogCache,
  dbtMetricLookupComplete,
  loadDbtMetricCatalog,
  summarizeDbtMetricLookup,
} from "./dbt-metric-catalog";

function connection(overrides: Record<string, unknown> = {}) {
  return {
    id: "conn-prod",
    label: "Prod dbt",
    status: "connected",
    config: { semanticLayerEnvironmentId: "123" },
    credentialRefs: [{ key: "DBT_SEMANTIC_LAYER_TOKEN" }],
    ...overrides,
  };
}

function metricPage(
  pageNum: number,
  totalPages: number,
  names: string[],
  totalItems = names.length,
) {
  return {
    response: {
      ok: true,
      status: 200,
      json: {
        data: {
          metricsPaginated: {
            items: names.map((name) => ({
              name,
              description: `${name} description`,
              type: "SIMPLE",
              dimensions: [{ name: "metric_time" }, { name: "plan" }],
              queryableTimeGranularities: ["day", "fiscal_quarter"],
            })),
            totalItems,
            totalPages,
          },
        },
      },
    },
    pageNum,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("loadDbtMetricCatalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearDbtMetricCatalogCache();
    mocks.hasAppSecret.mockResolvedValue(true);
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValue([connection()]);
  });

  it("pages the live catalog once, then serves later chats from the cache", async () => {
    mocks.executeProviderApiRequest.mockImplementation(
      async ({ body }: { body: { variables: { pageNum: number } } }) =>
        body.variables.pageNum === 1
          ? metricPage(1, 2, ["revenue"], 2)
          : metricPage(2, 2, ["weekly_active_users"], 2),
    );

    const first = await loadDbtMetricCatalog({ orgId: "org-1" });
    const second = await loadDbtMetricCatalog({ orgId: "org-1" });

    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(2);
    expect(mocks.executeProviderApiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "dbt",
        connectionId: "conn-prod",
        body: expect.objectContaining({
          variables: { environmentId: "123", pageNum: 1 },
        }),
      }),
    );
    expect(second).toEqual(first);
    expect(first).toEqual({
      status: "loaded",
      catalogs: [
        {
          status: "ready",
          connection: { id: "conn-prod", label: "Prod dbt" },
          totalItems: 2,
          metrics: [
            {
              name: "revenue",
              description: "revenue description",
              type: "SIMPLE",
              dimensions: ["metric_time", "plan"],
              granularities: ["day", "fiscal_quarter"],
            },
            expect.objectContaining({ name: "weekly_active_users" }),
          ],
        },
      ],
    });
    expect(dbtMetricLookupComplete(first)).toBe(true);
  });

  it("returns pending inside the budget and lets the cold fetch fill the cache for the next chat", async () => {
    const page = deferred<ReturnType<typeof metricPage>>();
    mocks.executeProviderApiRequest.mockReturnValue(page.promise);

    const [prefetch, concurrent] = await Promise.all([
      loadDbtMetricCatalog({ orgId: "org-1", maxWaitMs: 5 }),
      loadDbtMetricCatalog({ orgId: "org-1", maxWaitMs: 5 }),
    ]);
    expect(prefetch).toEqual({ status: "pending" });
    expect(concurrent).toEqual({ status: "pending" });
    expect(dbtMetricLookupComplete(prefetch)).toBe(false);

    const [[request]] = mocks.executeProviderApiRequest.mock.calls as [
      [{ signal: AbortSignal }],
    ];
    expect(request.signal.aborted).toBe(false);
    page.resolve(metricPage(1, 1, ["revenue"]));
    await vi.waitFor(async () => {
      const next = await loadDbtMetricCatalog({ orgId: "org-1", maxWaitMs: 5 });
      expect(next.status).toBe("loaded");
    });

    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(1);
  });

  describe("after the cache expires", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("answers from the expired catalog while one refresh replaces it", async () => {
      mocks.executeProviderApiRequest.mockResolvedValueOnce(
        metricPage(1, 1, ["revenue"]),
      );
      await loadDbtMetricCatalog({ orgId: "org-1" });
      vi.setSystemTime(Date.now() + 11 * 60_000);
      const refresh = deferred<ReturnType<typeof metricPage>>();
      mocks.executeProviderApiRequest.mockReturnValueOnce(refresh.promise);

      const [stale, concurrent] = await Promise.all([
        loadDbtMetricCatalog({ orgId: "org-1", maxWaitMs: 5 }),
        loadDbtMetricCatalog({ orgId: "org-1", maxWaitMs: 5 }),
      ]);

      for (const lookup of [stale, concurrent]) {
        expect(
          lookup.status === "loaded" &&
            lookup.catalogs[0]?.status === "ready" &&
            lookup.catalogs[0].metrics.map((metric) => metric.name),
        ).toEqual(["revenue"]);
      }
      expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(2);

      refresh.resolve(metricPage(1, 1, ["revenue", "churn"]));
      await vi.waitFor(async () => {
        const next = await loadDbtMetricCatalog({ orgId: "org-1" });
        expect(
          next.status === "loaded" &&
            next.catalogs[0]?.status === "ready" &&
            next.catalogs[0].metrics.map((metric) => metric.name),
        ).toEqual(["revenue", "churn"]);
      });
      expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(2);
    });

    it("stops answering from the expired catalog once its refresh fails", async () => {
      mocks.executeProviderApiRequest.mockResolvedValueOnce(
        metricPage(1, 1, ["revenue"]),
      );
      await loadDbtMetricCatalog({ orgId: "org-1" });
      vi.setSystemTime(Date.now() + 11 * 60_000);
      mocks.executeProviderApiRequest.mockRejectedValue(
        new Error("dbt Cloud unavailable"),
      );

      const stale = await loadDbtMetricCatalog({ orgId: "org-1" });
      expect(stale.status === "loaded" && stale.catalogs[0]?.status).toBe(
        "ready",
      );

      await vi.waitFor(async () => {
        const next = await loadDbtMetricCatalog({ orgId: "org-1" });
        expect(next.status === "loaded" && next.catalogs[0]?.status).toBe(
          "failed",
        );
      });
    });

    it("waits for a fresh catalog once the old one is more than an hour past expiry", async () => {
      mocks.executeProviderApiRequest.mockResolvedValueOnce(
        metricPage(1, 1, ["revenue"]),
      );
      await loadDbtMetricCatalog({ orgId: "org-1" });
      vi.setSystemTime(Date.now() + 71 * 60_000);
      mocks.executeProviderApiRequest.mockReturnValueOnce(
        deferred<ReturnType<typeof metricPage>>().promise,
      );

      const lookup = await loadDbtMetricCatalog({
        orgId: "org-1",
        maxWaitMs: 5,
      });

      expect(lookup).toEqual({ status: "pending" });
    });
  });

  it("reports a failed catalog read as failed, not as a catalog with no metrics", async () => {
    mocks.executeProviderApiRequest.mockResolvedValue({
      response: {
        ok: false,
        status: 503,
        json: { errors: [{ message: "Service unavailable for token=abc123" }] },
      },
    });

    const lookup = await loadDbtMetricCatalog({ orgId: "org-1" });

    expect(lookup).toEqual({
      status: "loaded",
      catalogs: [
        {
          status: "failed",
          connection: { id: "conn-prod", label: "Prod dbt" },
          message: expect.stringContaining("HTTP 503"),
        },
      ],
    });
    expect(JSON.stringify(lookup)).not.toContain("abc123");
    expect(dbtMetricLookupComplete(lookup)).toBe(false);
    expect(summarizeDbtMetricLookup(lookup)).toMatchObject({
      status: "partial",
      liveMetricCount: 0,
    });

    mocks.executeProviderApiRequest.mockResolvedValue(
      metricPage(1, 1, ["revenue"]),
    );
    expect(
      dbtMetricLookupComplete(await loadDbtMetricCatalog({ orgId: "org-1" })),
    ).toBe(true);
  });

  it("marks a catalog past the page cap as truncated", async () => {
    mocks.executeProviderApiRequest.mockImplementation(
      async ({ body }: { body: { variables: { pageNum: number } } }) =>
        metricPage(
          body.variables.pageNum,
          12,
          [`m${body.variables.pageNum}`],
          12,
        ),
    );

    const lookup = await loadDbtMetricCatalog({ orgId: "org-1" });

    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(10);
    expect(lookup).toMatchObject({
      status: "loaded",
      catalogs: [{ status: "truncated", totalItems: 12 }],
    });
    expect(dbtMetricLookupComplete(lookup)).toBe(false);
  });

  it("treats an environment with an empty semantic manifest as ready with no metrics", async () => {
    mocks.executeProviderApiRequest.mockResolvedValue({
      response: {
        ok: true,
        status: 200,
        json: { errors: [{ message: "Empty semantic manifest" }] },
      },
    });

    const lookup = await loadDbtMetricCatalog({ orgId: "org-1" });

    expect(lookup).toMatchObject({
      status: "loaded",
      catalogs: [{ status: "ready", metrics: [], totalItems: 0 }],
    });
  });

  it("separates absent dbt setup from a connection that cannot be read", async () => {
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValueOnce([]);
    expect(await loadDbtMetricCatalog({ orgId: "org-1" })).toEqual({
      status: "no-connection",
    });

    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValueOnce([
      connection({ config: {} }),
    ]);
    expect(await loadDbtMetricCatalog({ orgId: "org-1" })).toEqual({
      status: "not-configured",
    });

    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValueOnce([
      connection({ status: "needs_reauth" }),
    ]);
    const reauth = await loadDbtMetricCatalog({ orgId: "org-1" });
    expect(reauth).toMatchObject({
      status: "loaded",
      catalogs: [{ status: "failed" }],
    });
    expect(dbtMetricLookupComplete(reauth)).toBe(false);

    mocks.hasAppSecret.mockRejectedValueOnce(new Error("vault down"));
    const unreadableToken = await loadDbtMetricCatalog({ orgId: "org-1" });
    expect(unreadableToken.status).toBe("unavailable");
    expect(dbtMetricLookupComplete(unreadableToken)).toBe(false);

    mocks.resolveWorkspaceConnectionsForApp.mockRejectedValueOnce(
      new Error("Workspace connections require an authenticated user."),
    );
    expect((await loadDbtMetricCatalog({ orgId: "org-1" })).status).toBe(
      "unavailable",
    );
    expect(mocks.executeProviderApiRequest).not.toHaveBeenCalled();
  });
});

describe("summarizeDbtMetricLookup", () => {
  const catalog = (metrics: Array<Record<string, unknown>>) => ({
    status: "loaded" as const,
    catalogs: [
      {
        status: "ready" as const,
        connection: { id: "conn-prod", label: "Prod dbt" },
        totalItems: metrics.length,
        metrics: metrics.map((metric) => ({
          dimensions: [],
          granularities: ["DAY"],
          ...metric,
        })) as never,
      },
    ],
  });

  it("lists every metric of a small catalog with the first paragraph of its description", () => {
    const summary = summarizeDbtMetricLookup(
      catalog([
        {
          name: "weekly_active_builders",
          type: "CUMULATIVE",
          description:
            "Pod 2 North Star. Distinct users who built in the trailing\n7 days.\n\n- Content edit: a write.",
        },
        { name: "arr" },
      ]),
    );

    expect(summary.metrics).toEqual([
      { name: "arr" },
      {
        name: "weekly_active_builders",
        type: "CUMULATIVE",
        summary:
          "Pod 2 North Star. Distinct users who built in the trailing 7 days.",
      },
    ]);
  });

  it("leaves a large catalog to search instead of listing it", () => {
    const summary = summarizeDbtMetricLookup(
      catalog(
        Array.from({ length: 26 }, (_, index) => ({ name: `m_${index}` })),
      ),
    );

    expect(summary.liveMetricCount).toBe(26);
    expect(summary).not.toHaveProperty("metrics");
  });
});
