import {
  getOrCreateRequestDbPool,
  retainRequestDbPoolScope,
  runWithRequestDbPoolScope,
} from "@agent-native/core/db/request-pool-context";
import type { SqlPanel } from "@agent-native/toolkit/dashboard/sql-dashboard-types";
import {
  APP_SERIES_COLORS,
  UNKNOWN_APP_COLOR,
} from "@agent-native/toolkit/dashboard/tokens/app-series-colors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CONNECT_UNDERCOUNT,
  SETUP_INCIDENT,
  SKIPS_UNTRACKED,
} from "../../shared/annotation-fixtures";

const mocks = vi.hoisted(() => ({
  runWithRequestContext: vi.fn(
    (_ctx: unknown, fn: () => unknown | Promise<unknown>) => fn(),
  ),
  resolveAnalyticsPanelSource: vi.fn(),
  renderReportChartSvg: vi.fn(
    (_input: unknown) => "<svg xmlns='http://www.w3.org/2000/svg'/>",
  ),
  renderFunnelChartSvg: vi.fn(
    (_input: unknown) => "<svg xmlns='http://www.w3.org/2000/svg'/>",
  ),
}));

vi.mock("@agent-native/core/server", () => ({
  OG_FONT_FAMILY: "Liberation Sans",
  runWithRequestContext: mocks.runWithRequestContext,
  resolveOgFontFiles: () => ["/tmp/LiberationSans-Regular.ttf"],
}));
vi.mock("./dashboard-panel-source-resolver", () => ({
  resolveAnalyticsPanelSource: mocks.resolveAnalyticsPanelSource,
}));
vi.mock("./dashboard-panel-query", () => ({
  normalizeDashboardPanelQuery: (_source: string, query: unknown) => {
    if (!query || typeof query !== "string") {
      throw new Error("Missing or invalid query");
    }
    return query;
  },
}));
vi.mock("./report-chart-svg", () => ({
  REPORT_CHART_FONT_FAMILY: "Liberation Sans",
  renderReportChartSvg: mocks.renderReportChartSvg,
  renderFunnelChartSvg: mocks.renderFunnelChartSvg,
}));
vi.mock("@resvg/resvg-js", () => ({
  Resvg: class {
    constructor(
      readonly svg: string,
      readonly options: unknown,
    ) {}
    render() {
      return { asPng: () => new Uint8Array([137, 80, 78, 71]) };
    }
  },
}));

const { fetchReportPanelData, renderReportEmail } =
  await import("./dashboard-report-render");

function deferred<T = unknown>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function panel(overrides: Partial<SqlPanel> & { id: string }): SqlPanel {
  return {
    title: `Panel ${overrides.id}`,
    sql: "select 1",
    source: "first-party",
    chartType: "table",
    width: 1,
    ...overrides,
  };
}

function snapshotOf(panels: SqlPanel[]) {
  return {
    dashboardId: "dash_1",
    title: "Growth",
    filters: { f_timeRange: "30d" },
    dashboardUrl: "https://analytics.example.test/dashboards/dash_1",
    reportSettingsUrl:
      "https://analytics.example.test/dashboards/dash_1?reportSettings=1",
    generatedAt: "2026-07-26T00:00:00.000Z",
    panelIds: panels.filter((p) => p.chartType !== "section").map((p) => p.id),
    panels,
  };
}

const owner = { ownerEmail: "owner@example.test", orgId: "org_1" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.runWithRequestContext.mockImplementation(
    (_ctx: unknown, fn: () => unknown | Promise<unknown>) => fn(),
  );
  mocks.renderReportChartSvg.mockReturnValue(
    "<svg xmlns='http://www.w3.org/2000/svg'/>",
  );
  mocks.renderFunnelChartSvg.mockReturnValue(
    "<svg xmlns='http://www.w3.org/2000/svg'/>",
  );
});

afterEach(() => {
  vi.useRealTimers();
});

describe("fetchReportPanelData", () => {
  it("keeps a failed query distinguishable from an empty result set", async () => {
    mocks.resolveAnalyticsPanelSource.mockImplementation(
      async (request: { query: string }) => {
        if (request.query.includes("boom")) {
          throw new Error('relation "events" does not exist');
        }
        return { rows: [], schema: [] };
      },
    );

    const data = await fetchReportPanelData({
      ...owner,
      snapshot: snapshotOf([
        panel({ id: "broken", sql: "select boom" }),
        panel({ id: "empty", sql: "select nothing" }),
      ]),
    });

    expect(data.get("broken")).toEqual({
      status: "query-failed",
      message: 'relation "events" does not exist',
    });
    expect(data.get("empty")).toEqual({ status: "rows", rows: [], schema: [] });
  });

  it("reads only the traffic the report saved, never the dashboard's default", async () => {
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      rows: [],
      schema: [],
    });
    const panels = [panel({ id: "signups", sql: "select 1" })];

    await fetchReportPanelData({
      ...owner,
      snapshot: {
        ...snapshotOf(panels),
        filters: { f_traffic_environment: "production" },
      },
    });
    expect(mocks.resolveAnalyticsPanelSource.mock.lastCall?.[0]).toMatchObject({
      trafficEnvironment: "production",
    });

    await fetchReportPanelData({ ...owner, snapshot: snapshotOf(panels) });
    expect(
      mocks.resolveAnalyticsPanelSource.mock.lastCall?.[0],
    ).not.toHaveProperty("trafficEnvironment");

    await fetchReportPanelData({
      ...owner,
      snapshot: {
        ...snapshotOf(panels),
        filters: { f_traffic_environment: "all" },
      },
    });
    expect(
      mocks.resolveAnalyticsPanelSource.mock.lastCall?.[0],
    ).not.toHaveProperty("trafficEnvironment");
  });

  it("fails a report saved with a traffic value the filter doesn't offer", async () => {
    const panels = [panel({ id: "signups", sql: "select 1" })];

    const data = await fetchReportPanelData({
      ...owner,
      snapshot: {
        ...snapshotOf(panels),
        filters: { f_traffic_environment: "staging" },
      },
    });

    expect(data.get("signups")).toMatchObject({ status: "query-failed" });
    expect(mocks.resolveAnalyticsPanelSource).not.toHaveBeenCalled();
  });

  it("maps a missing-credential response to its own status", async () => {
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      error: "missing_api_key",
      key: "BIGQUERY_PROJECT_ID",
      label: "BigQuery",
      message: "Connect your BigQuery account to see this data",
      settingsPath: "/data-sources",
    });

    const data = await fetchReportPanelData({
      ...owner,
      snapshot: snapshotOf([panel({ id: "bq", source: "bigquery" })]),
    });

    expect(data.get("bq")).toEqual({
      status: "missing-credential",
      message: "Connect your BigQuery account to see this data",
    });
  });

  it("runs every panel under the subscription owner's request context", async () => {
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      rows: [],
      schema: [],
    });

    await fetchReportPanelData({
      ...owner,
      snapshot: snapshotOf([panel({ id: "a" }), panel({ id: "b" })]),
    });

    expect(mocks.runWithRequestContext).toHaveBeenCalledTimes(1);
    expect(mocks.runWithRequestContext.mock.calls[0][0]).toEqual({
      userEmail: "owner@example.test",
      orgId: "org_1",
    });
    expect(mocks.resolveAnalyticsPanelSource.mock.calls[0][1]).toEqual({
      userEmail: "owner@example.test",
      orgId: "org_1",
    });
  });

  it("passes the panel timeout through to the source resolver", async () => {
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      rows: [],
      schema: [],
    });

    await fetchReportPanelData({
      ...owner,
      perPanelTimeoutMs: 147,
      snapshot: snapshotOf([panel({ id: "a" })]),
    });

    expect(mocks.resolveAnalyticsPanelSource).toHaveBeenCalledWith(
      {
        source: "first-party",
        query: "select 1",
        timeoutMs: 147,
        signal: expect.any(AbortSignal),
      },
      {
        userEmail: "owner@example.test",
        orgId: "org_1",
      },
    );
  });

  it("does not query unscoped when there is no owner", async () => {
    const data = await fetchReportPanelData({
      ownerEmail: "  ",
      snapshot: snapshotOf([panel({ id: "a" })]),
    });

    expect(data.get("a")?.status).toBe("missing-credential");
    expect(mocks.resolveAnalyticsPanelSource).not.toHaveBeenCalled();
    expect(mocks.runWithRequestContext).not.toHaveBeenCalled();
  });

  it("marks extension panels not-emailable and skips section panels", async () => {
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      rows: [],
      schema: [],
    });

    const data = await fetchReportPanelData({
      ...owner,
      snapshot: snapshotOf([
        panel({ id: "head", chartType: "section" }),
        panel({ id: "ext", chartType: "extension" }),
      ]),
    });

    expect(data.has("head")).toBe(false);
    expect(data.get("ext")?.status).toBe("not-emailable");
    expect(mocks.resolveAnalyticsPanelSource).not.toHaveBeenCalled();
  });

  it("serializes first-party panels without blocking external panels", async () => {
    const firstPartyFirst = deferred<{
      rows: Record<string, unknown>[];
      schema: never[];
    }>();
    const firstPartySecond = deferred<{
      rows: Record<string, unknown>[];
      schema: never[];
    }>();
    mocks.resolveAnalyticsPanelSource.mockImplementation(
      (request: { query: string }) => {
        if (request.query === "select first") return firstPartyFirst.promise;
        if (request.query === "select second") return firstPartySecond.promise;
        return Promise.resolve({
          rows: [{ query: request.query }],
          schema: [],
        });
      },
    );

    const dataPromise = fetchReportPanelData({
      ...owner,
      snapshot: snapshotOf([
        panel({ id: "first", sql: "select first" }),
        panel({ id: "second", sql: "select second" }),
        panel({
          id: "external",
          source: "bigquery",
          sql: "select external",
        }),
      ]),
    });

    await vi.waitFor(() => {
      expect(mocks.resolveAnalyticsPanelSource).toHaveBeenCalledTimes(2);
    });
    expect(
      mocks.resolveAnalyticsPanelSource.mock.calls.map(
        ([request]) => request.query,
      ),
    ).toEqual(["select first", "select external"]);

    firstPartyFirst.resolve({
      rows: [{ query: "select first" }],
      schema: [],
    });
    await vi.waitFor(() => {
      expect(mocks.resolveAnalyticsPanelSource).toHaveBeenCalledTimes(3);
    });
    expect(mocks.resolveAnalyticsPanelSource.mock.calls[2]?.[0].query).toBe(
      "select second",
    );

    firstPartySecond.resolve({
      rows: [{ query: "select second" }],
      schema: [],
    });
    await expect(dataPromise).resolves.toBeInstanceOf(Map);
  });

  it("preserves four-way concurrency for external panels", async () => {
    const pending = Array.from({ length: 5 }, () =>
      deferred<{ rows: Record<string, unknown>[]; schema: never[] }>(),
    );
    mocks.resolveAnalyticsPanelSource.mockImplementation(
      (request: { query: string }) => {
        const index = Number(request.query.replace("select ", ""));
        return pending[index]!.promise;
      },
    );

    const dataPromise = fetchReportPanelData({
      ...owner,
      snapshot: snapshotOf(
        pending.map((_, index) =>
          panel({
            id: `external-${index}`,
            source: "bigquery",
            sql: `select ${index}`,
          }),
        ),
      ),
    });

    await vi.waitFor(() => {
      expect(mocks.resolveAnalyticsPanelSource).toHaveBeenCalledTimes(4);
    });
    expect(
      mocks.resolveAnalyticsPanelSource.mock.calls.map(
        ([request]) => request.query,
      ),
    ).toEqual(["select 0", "select 1", "select 2", "select 3"]);

    pending[0]!.resolve({ rows: [{ index: 0 }], schema: [] });
    await vi.waitFor(() => {
      expect(mocks.resolveAnalyticsPanelSource).toHaveBeenCalledTimes(5);
    });
    pending.slice(1).forEach((item, index) => {
      item.resolve({ rows: [{ index: index + 1 }], schema: [] });
    });

    await expect(dataPromise).resolves.toBeInstanceOf(Map);
  });

  it("cancels a timed-out report source and releases its request pool", async () => {
    let sourceSignal: AbortSignal | undefined;
    let sourceWork: Promise<never> | undefined;
    const ended = vi.fn(async () => {});
    mocks.resolveAnalyticsPanelSource.mockImplementation(
      (request: { signal?: AbortSignal }) => {
        sourceSignal = request.signal;
        sourceWork = retainRequestDbPoolScope(
          new Promise<never>((_resolve, reject) => {
            request.signal?.addEventListener(
              "abort",
              () => reject(new Error("source cancelled")),
              { once: true },
            );
          }),
        );
        return sourceWork;
      },
    );
    const data = await runWithRequestDbPoolScope(true, undefined, async () => {
      getOrCreateRequestDbPool("report-timeout-fixture", () => ({
        end: ended,
      }));
      return fetchReportPanelData({
        ...owner,
        perPanelTimeoutMs: 20,
        snapshot: snapshotOf([panel({ id: "slow", source: "bigquery" })]),
      });
    });
    expect(data.get("slow")).toMatchObject({
      status: "query-failed",
      timedOut: true,
    });
    expect(sourceSignal?.aborted).toBe(true);
    await expect(sourceWork).rejects.toThrow("source cancelled");
    expect(ended).toHaveBeenCalledOnce();
  });

  it("lets healthy panels resolve while another panel hangs past its timeout", async () => {
    mocks.resolveAnalyticsPanelSource.mockImplementation(
      (request: { query: string }) => {
        if (request.query.includes("slow")) {
          return new Promise(() => {});
        }
        return Promise.resolve({ rows: [{ n: 2 }], schema: [] });
      },
    );

    const data = await fetchReportPanelData({
      ...owner,
      perPanelTimeoutMs: 20,
      snapshot: snapshotOf([
        panel({ id: "slow", source: "bigquery", sql: "select slow" }),
        panel({ id: "fast", source: "bigquery", sql: "select fast" }),
      ]),
    });

    expect(data.get("slow")).toEqual({
      status: "query-failed",
      message: "Panel query timed out after 0s",
      timedOut: true,
    });
    expect(data.get("fast")).toEqual({
      status: "rows",
      rows: [{ n: 2 }],
      schema: [],
    });
  });

  it("fails the panel loudly when a source returns no row set", async () => {
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({ schema: [] });

    const data = await fetchReportPanelData({
      ...owner,
      snapshot: snapshotOf([panel({ id: "a" })]),
    });

    expect(data.get("a")).toEqual({
      status: "query-failed",
      message: "Panel source returned no row set",
    });
  });

  it("redacts credential-looking text from query errors", async () => {
    mocks.resolveAnalyticsPanelSource.mockRejectedValue(
      new Error("auth failed: api_key=sk-not-a-real-key"),
    );

    const data = await fetchReportPanelData({
      ...owner,
      snapshot: snapshotOf([panel({ id: "a" })]),
    });

    const result = data.get("a");
    expect(result?.status).toBe("query-failed");
    expect(result && "message" in result ? result.message : "").not.toContain(
      "sk-not-a-real-key",
    );
  });
});

describe("renderReportEmail", () => {
  it.each([
    { columns: [] },
    { columns: [null, { key: "private", hidden: true, width: "wide" }] },
    { columns: [{ key: "missing" }, { key: "private", hidden: true }] },
    { columns: [{ key: "private" }, { key: "private", hidden: true }] },
    { columns: { private: { hidden: true } } },
    { columns: [null, {}] },
  ])(
    "does not repopulate an empty table projection in either email body: $columns",
    async ({ columns }) => {
      const rendered = await renderReportEmail({
        snapshot: snapshotOf([
          panel({ id: "restricted", config: { columns: columns as never } }),
        ]),
        panelData: new Map([
          [
            "restricted",
            {
              status: "rows" as const,
              rows: [{ private: "hidden-value", extra: "unlisted-value" }],
              schema: [],
            },
          ],
        ]),
      });
      for (const body of [rendered.html, rendered.text]) {
        expect(body).toContain("No visible columns.");
        expect(body).not.toContain("hidden-value");
        expect(body).not.toContain("unlisted-value");
      }
    },
  );

  it("renders only the visible cell and suppresses its hidden link target", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "restricted",
          config: {
            columns: [
              { key: "name", format: "link", linkKey: "destination" },
              { key: "destination" },
              null,
              { key: "destination", hidden: true },
            ] as never,
          },
        }),
      ]),
      panelData: new Map([
        [
          "restricted",
          {
            status: "rows" as const,
            rows: [
              {
                name: "Visible label",
                destination: "https://files.example.test/hidden-value",
              },
            ],
            schema: [],
          },
        ],
      ]),
    });
    for (const body of [rendered.html, rendered.text]) {
      expect(body).toContain("Visible label");
      expect(body).not.toContain("hidden-value");
      expect(body).not.toContain("destination");
    }
  });

  it("renders table data when legacy columns are object-shaped", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({ id: "legacy", config: { columns: { name: {} } as never } }),
      ]),
      panelData: new Map([
        [
          "legacy",
          { status: "rows" as const, rows: [{ name: "Ada" }], schema: [] },
        ],
      ]),
    });

    expect(rendered.degradedPanelIds).toEqual([]);
    expect(rendered.html).toContain("Ada");
  });

  it("reports no degraded panels for a fully successful report", async () => {
    const panels = [
      panel({ id: "t1" }),
      panel({ id: "m1", chartType: "metric", config: { yKey: "total" } }),
    ];
    const rendered = await renderReportEmail({
      snapshot: snapshotOf(panels),
      panelData: new Map([
        ["t1", { status: "rows" as const, rows: [{ a: 1 }], schema: [] }],
        [
          "m1",
          { status: "rows" as const, rows: [{ total: 4200 }], schema: [] },
        ],
      ]),
    });

    expect(rendered.degradedPanelIds).toEqual([]);
    expect(rendered.html).toContain("4,200");
    expect(rendered.html).not.toContain("incomplete");
  });

  it("treats a genuinely empty result as complete, not degraded", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([panel({ id: "t1" })]),
      panelData: new Map([
        ["t1", { status: "rows" as const, rows: [], schema: [] }],
      ]),
    });

    expect(rendered.degradedPanelIds).toEqual([]);
    expect(rendered.html).toContain("No rows returned.");
  });

  it("marks failed and missing-credential panels degraded and names the reason", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({ id: "ok" }),
        panel({ id: "bad" }),
        panel({ id: "nokey" }),
        panel({ id: "never" }),
      ]),
      panelData: new Map([
        ["ok", { status: "rows" as const, rows: [{ a: 1 }], schema: [] }],
        [
          "bad",
          {
            status: "query-failed" as const,
            message: "syntax error at line 3",
          },
        ],
        [
          "nokey",
          {
            status: "missing-credential" as const,
            message: "Connect your BigQuery account to see this data",
          },
        ],
      ]),
    });

    expect(rendered.degradedPanelIds).toEqual(["bad", "nokey", "never"]);
    expect(rendered.html).toContain("syntax error at line 3");
    expect(rendered.html).toContain("Connect your BigQuery account");
    expect(rendered.html).toContain("could not be rendered from real data");
    expect(rendered.text).toContain("INCOMPLETE REPORT");
  });

  it("escapes hostile panel titles and cell values", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "x",
          title: "<script>alert('t')</script>",
          config: { columns: [{ key: "name" }] },
        }),
      ]),
      panelData: new Map([
        [
          "x",
          {
            status: "rows" as const,
            rows: [{ name: "<img src=x onerror=alert(1)> | second\nline" }],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).not.toContain("<img src=x");
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(rendered.text).toContain(
      "<img src=x onerror=alert(1)> \\| second line",
    );
  });

  it("only emits http(s) hrefs for link columns", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "links",
          config: {
            columns: [
              { key: "safe", format: "link" },
              { key: "unsafe", format: "link" },
            ],
          },
        }),
      ]),
      panelData: new Map([
        [
          "links",
          {
            status: "rows" as const,
            rows: [
              {
                safe: "https://example.test/a",
                unsafe: "javascript:alert(1)",
              },
            ],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.html).toContain('href="https://example.test/a"');
    expect(rendered.html).not.toContain('href="javascript:');
    expect(rendered.html).toContain(
      '<td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;">javascript:alert(1)</td>',
    );
  });

  it("shows duration columns and tiles as text, as the dashboard does", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "checks",
          config: {
            columns: [
              { key: "check" },
              { key: "median", label: "Median time", format: "duration" },
            ],
          },
        }),
        panel({
          id: "to-merge",
          chartType: "metric",
          config: { yFormatter: "duration" },
        }),
      ]),
      panelData: new Map([
        [
          "checks",
          {
            status: "rows" as const,
            rows: [
              { check: "build", median: 960 },
              { check: "lint", median: "120" },
              { check: "docs", median: null },
            ],
            schema: [],
          },
        ],
        [
          "to-merge",
          {
            status: "rows" as const,
            rows: [{ seconds: 57600 }],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.text).toContain("build | 16 min");
    expect(rendered.text).toContain("lint | 2 min");
    expect(rendered.text).toContain("docs | –");
    expect(rendered.html).toContain(">16 hours</p>");
  });

  it("shows the duration dash for missing and invalid durations", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "checks",
          config: {
            columns: [
              { key: "check" },
              { key: "median", label: "Median time", format: "duration" },
            ],
          },
        }),
        panel({
          id: "to-merge",
          chartType: "metric",
          config: { yFormatter: "duration" },
        }),
      ]),
      panelData: new Map([
        [
          "checks",
          {
            status: "rows" as const,
            rows: [
              { check: "lint", median: Number.NaN },
              { check: "docs", median: "" },
              { check: "types", median: "Infinity" },
            ],
            schema: [],
          },
        ],
        [
          "to-merge",
          {
            status: "rows" as const,
            rows: [{ seconds: null }],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.text).toContain("lint | –");
    expect(rendered.text).toContain("docs | –");
    expect(rendered.text).toContain("types | –");
    expect(rendered.html).toContain(">–</p>");
    expect(rendered.html).not.toContain(">null</p>");
  });

  it("attaches exactly one inline PNG per chart panel and references it by cid", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "chart 1",
          chartType: "bar",
          config: { xKey: "day", yKeys: ["signups"] },
        }),
      ]),
      panelData: new Map([
        [
          "chart 1",
          {
            status: "rows" as const,
            rows: [
              { day: "2026-07-01", signups: 3 },
              { day: "2026-07-02", signups: 5 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.attachments).toHaveLength(1);
    const [attachment] = rendered.attachments;
    expect(attachment.disposition).toBe("inline");
    expect(attachment.contentType).toBe("image/png");
    expect(attachment.content.byteLength).toBeGreaterThan(0);
    expect(rendered.html).toContain(`cid:${attachment.contentId}`);
    expect(rendered.degradedPanelIds).toEqual([]);

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      labels: string[];
      series: Array<{ label: string; data: Array<number | null> }>;
      type: string;
    };
    expect(chartInput.type).toBe("bar");
    expect(chartInput.labels).toEqual(["2026-07-01", "2026-07-02"]);
    expect(chartInput.series).toEqual([
      { label: "signups", data: [3, 5], color: expect.any(String) },
    ]);
  });

  it("pads finite dashboard ranges in email charts through today", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-05T12:00:00Z"));
    const dailyPanel = panel({
      id: "daily",
      chartType: "line",
      config: {
        pivot: { xKey: "date", seriesKey: "template", valueKey: "visitors" },
      },
    });

    await renderReportEmail({
      snapshot: {
        ...snapshotOf([dailyPanel]),
        filters: { f_timeRange: "5d" },
      },
      panelData: new Map([
        [
          "daily",
          {
            status: "rows" as const,
            rows: [
              { date: "2026-07-03", template: "content", visitors: 1 },
              { date: "2026-07-04", template: "content", visitors: 4 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      labels: string[];
      series: Array<{ label: string; data: Array<number | null> }>;
    };
    expect(chartInput.labels).toEqual([
      "2026-07-01",
      "2026-07-02",
      "2026-07-03",
      "2026-07-04",
      "2026-07-05",
    ]);
    expect(chartInput.series).toEqual([
      { label: "content", data: [0, 0, 1, 4, 0], color: expect.any(String) },
    ]);
  });

  it("keeps Prometheus labels distinct and preserves dual-axis formatters", async () => {
    await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "prometheus",
          source: "prometheus",
          chartType: "line",
          config: {
            xKey: "day",
            yKeys: [
              'node_filesystem_avail_bytes{device="/"}',
              'node_filesystem_avail_bytes{device="/System/Volumes/Data"}',
            ],
            rightYKeys: [
              'node_filesystem_avail_bytes{device="/System/Volumes/Data"}',
            ],
            rightYFormatter: "percent",
          },
        }),
      ]),
      panelData: new Map([
        [
          "prometheus",
          {
            status: "rows" as const,
            rows: [
              {
                day: "2026-07-01",
                'node_filesystem_avail_bytes{device="/"}': 0.4,
                'node_filesystem_avail_bytes{device="/System/Volumes/Data"}': 0.2,
              },
            ],
            schema: [],
          },
        ],
      ]),
    });

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      series: Array<{ label: string; formatter?: string }>;
    };
    expect(chartInput.series.map((entry) => entry.label)).toEqual([
      "device=/ node_filesystem_avail_bytes",
      "device=/System/Volumes/Data node_filesystem_avail_bytes",
    ]);
    expect(chartInput.series[1]?.formatter).toBe("percent");
  });

  it("does not invent zero bars for days a pivoted bar chart never returned", async () => {
    await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "bars",
          chartType: "bar",
          config: { pivot: { xKey: "day", seriesKey: "team", valueKey: "n" } },
        }),
      ]),
      panelData: new Map([
        [
          "bars",
          {
            status: "rows" as const,
            rows: [
              { day: "2026-07-01", team: "alpha", n: 5 },
              { day: "2026-07-03", team: "alpha", n: 7 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      labels: string[];
      series: Array<{ data: Array<number | null> }>;
    };
    expect(chartInput.labels).toEqual(["2026-07-01", "2026-07-03"]);
    expect(chartInput.series[0].data).toEqual([5, 7]);
  });

  it("pivots table panels the way the dashboard does", async () => {
    const rendered = await renderReportEmail({
      snapshot: {
        ...snapshotOf([
          panel({
            id: "pivoted",
            chartType: "table",
            config: {
              pivot: { xKey: "day", seriesKey: "team", valueKey: "n" },
            },
          }),
        ]),
        filters: { f_timeRange: "all" },
      },
      panelData: new Map([
        [
          "pivoted",
          {
            status: "rows" as const,
            rows: [
              { day: "2026-07-01", team: "alpha", n: 5 },
              { day: "2026-07-01", team: "beta", n: 3 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.text).toContain("day | alpha | beta");
    expect(rendered.text).toContain("2026-07-01 | 5 | 3");
    expect(rendered.text).not.toContain("| team |");
  });

  it("draws rollup subtotal rows the way the dashboard does", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({ id: "rollup", config: { subtotalKey: "level" } }),
      ]),
      panelData: new Map([
        [
          "rollup",
          {
            status: "rows" as const,
            rows: [
              { region: "EMEA", product: "Pro", revenue: 10, level: 0 },
              { region: "EMEA", product: null, revenue: 10, level: 1 },
              { region: null, product: null, revenue: 10, level: 2 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.text).toContain("region | product | revenue\n");
    expect(rendered.text).toContain("EMEA | Total | 10");
    expect(rendered.text).toContain("Total |  | 10");
    expect(rendered.html).toContain("font-weight:600;");
  });

  it("charts legacy stacked-* panels instead of dropping them to a table", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "legacy",
          chartType: "stacked-area" as SqlPanel["chartType"],
          config: { xKey: "day", yKeys: ["n"] },
        }),
      ]),
      panelData: new Map([
        [
          "legacy",
          {
            status: "rows" as const,
            rows: [
              { day: "2026-07-01", n: 1 },
              { day: "2026-07-02", n: 2 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.attachments).toHaveLength(1);
    expect(
      (mocks.renderReportChartSvg.mock.calls[0][0] as { type: string }).type,
    ).toBe("area");
  });

  it("ignores config.color, which the dashboard never uses as a chart color", async () => {
    await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "colored",
          chartType: "bar",
          config: { xKey: "day", yKeys: ["n"], color: "region" },
        }),
      ]),
      panelData: new Map([
        [
          "colored",
          {
            status: "rows" as const,
            rows: [{ day: "2026-07-01", n: 1 }],
            schema: [],
          },
        ],
      ]),
    });

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      series: Array<{ color: string }>;
    };
    expect(chartInput.series[0].color).toBe("#0284c7");
  });

  it("degrades a chart panel when rasterization is unavailable", async () => {
    mocks.renderReportChartSvg.mockImplementation(() => {
      throw new Error("Failed to load native binding");
    });

    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({ id: "chart", chartType: "line", config: { xKey: "day" } }),
      ]),
      panelData: new Map([
        [
          "chart",
          {
            status: "rows" as const,
            rows: [{ day: "2026-07-01", signups: 3 }],
            schema: [],
          },
        ],
      ]),
    });

    expect(rendered.attachments).toEqual([]);
    expect(rendered.degradedPanelIds).toEqual(["chart"]);
    expect(rendered.html).toContain("Failed to load native binding");
  });
});

describe("reportPanelVariables", () => {
  it("passes a text filter value through unchanged, even when it matches the multi-select marker", async () => {
    const { reportPanelVariables } = await import("./dashboard-report-render");
    const vars = reportPanelVariables({
      variables: {},
      filters: { f_query: "__empty__" },
    } as unknown as Parameters<typeof reportPanelVariables>[0]);

    expect(vars.query).toBe("__empty__");
  });

  it("keeps a cleared multi-select empty over a dashboard variable of the same name", async () => {
    const { reportPanelVariables } = await import("./dashboard-report-render");
    const vars = reportPanelVariables({
      variables: { plan: "enterprise" },
      filters: { f_plan: "" },
    } as unknown as Parameters<typeof reportPanelVariables>[0]);

    expect(vars.plan).toBe("");
  });
});

describe("report chart parity with the dashboard", () => {
  it("splits a funnel by funnelOutcomes and notes stages that cannot split", async () => {
    const funnelOutcomes = {
      completedKey: "completed",
      skippedKey: "skipped",
      leftKey: "left_here",
    };
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "steps",
          chartType: "funnel",
          config: { xKey: "step", yKey: "shown", funnelOutcomes },
        }),
        panel({
          id: "plain",
          chartType: "funnel",
          config: { xKey: "step", yKey: "shown" },
        }),
      ]),
      panelData: new Map(
        ["steps", "plain"].map((id) => [
          id,
          {
            status: "rows" as const,
            rows: [
              {
                step: "Your role",
                shown: 100,
                completed: 60,
                skipped: 30,
                left_here: 4,
              },
              {
                step: "Connect",
                shown: 50,
                completed: 45,
                skipped: 0,
                left_here: 9,
              },
            ],
            schema: [],
          },
        ]),
      ),
    });

    const [split, plain] = mocks.renderFunnelChartSvg.mock.calls.map(
      ([input]) =>
        input as {
          rows: Array<{ label: string; outcomes?: unknown }>;
          outcomes?: { keys: unknown };
        },
    );
    expect(split.outcomes?.keys).toEqual(funnelOutcomes);
    expect(split.rows.map((row) => row.outcomes ?? null)).toEqual([
      { completed: 60, skipped: 30, movedOn: 6, left: 4, optional: false },
      null,
    ]);
    expect(plain).not.toHaveProperty("outcomes");
    expect(rendered.html).toContain(
      "Stage &quot;Connect&quot;: completed, skipped and left add up to more than shown",
    );
    expect(rendered.degradedPanelIds).toEqual([]);
  });

  it("keeps the first 400 bars of a category chart and says so", async () => {
    const rendered = await renderReportEmail({
      snapshot: snapshotOf([
        panel({
          id: "pages",
          chartType: "bar",
          config: { xKey: "page", yKey: "views" },
        }),
      ]),
      panelData: new Map([
        [
          "pages",
          {
            status: "rows" as const,
            rows: Array.from({ length: 450 }, (_, index) => ({
              page: `/page-${index}`,
              views: 450 - index,
            })),
            schema: [],
          },
        ],
      ]),
    });

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      labels: string[];
    };
    expect(chartInput.labels).toHaveLength(400);
    expect(chartInput.labels[0]).toBe("/page-0");
    expect(rendered.html).toContain("showing the first 400 of 450 points");
  });

  it("stacks pivoted series largest first with Other last, like the dashboard", async () => {
    await renderReportEmail({
      snapshot: {
        ...snapshotOf([
          panel({
            id: "stacked",
            chartType: "area",
            config: {
              stacked: true,
              pivot: { xKey: "day", seriesKey: "template", valueKey: "n" },
            },
          }),
        ]),
        filters: { f_timeRange: "all" },
      },
      panelData: new Map([
        [
          "stacked",
          {
            status: "rows" as const,
            rows: [
              { day: "2026-07-01", template: "other", n: 500 },
              { day: "2026-07-01", template: "mail", n: 3 },
              { day: "2026-07-01", template: "slides", n: 30 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      series: Array<{ label: string }>;
    };
    expect(chartInput.series.map((entry) => entry.label)).toEqual([
      "slides",
      "mail",
      "other",
    ]);
  });

  it("keeps each stacked series' configured color after ranking", async () => {
    await renderReportEmail({
      snapshot: {
        ...snapshotOf([
          panel({
            id: "feedback",
            chartType: "bar",
            config: {
              stacked: true,
              colors: ["#10b981", "#ef4444"],
              pivot: {
                xKey: "model",
                seriesKey: "sentiment",
                valueKey: "responses",
              },
            },
          }),
        ]),
        filters: { f_timeRange: "all" },
      },
      panelData: new Map([
        [
          "feedback",
          {
            status: "rows" as const,
            rows: [
              { model: "a", sentiment: "positive", responses: 5 },
              { model: "a", sentiment: "negative", responses: 20 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      series: Array<{ label: string; color: string }>;
    };
    expect(
      chartInput.series.map((entry) => [entry.label, entry.color]),
    ).toEqual([
      ["negative", "#ef4444"],
      ["positive", "#10b981"],
    ]);
  });

  it("draws each app in the same fixed color as the dashboard", async () => {
    await renderReportEmail({
      snapshot: {
        ...snapshotOf([
          panel({
            id: "daily",
            chartType: "area",
            config: {
              stacked: true,
              pivot: {
                xKey: "date",
                seriesKey: "template",
                valueKey: "visitors",
              },
            },
          }),
        ]),
        filters: { f_timeRange: "all" },
      },
      panelData: new Map([
        [
          "daily",
          {
            status: "rows" as const,
            rows: [
              { date: "2026-10-01", template: "slides", visitors: 2 },
              { date: "2026-10-01", template: "mail", visitors: 9 },
              { date: "2026-10-01", template: "unknown", visitors: 1 },
            ],
            schema: [],
          },
        ],
      ]),
    });

    const chartInput = mocks.renderReportChartSvg.mock.calls[0][0] as {
      series: Array<{ label: string; color: string }>;
    };
    expect(
      chartInput.series.map((entry) => [entry.label, entry.color]),
    ).toEqual([
      ["mail", APP_SERIES_COLORS.mail],
      ["slides", APP_SERIES_COLORS.slides],
      ["unknown", UNKNOWN_APP_COLOR],
    ]);
  });
});

describe("renderReportEmail key dates", () => {
  const rows = [
    { date: "2026-10-12", people: 10 },
    { date: "2026-10-13", people: 12 },
    { date: "2026-10-14", people: 30 },
  ];
  const keyDates = [
    {
      date: "2026-10-14",
      time: "00:01",
      timeZone: "America/Los_Angeles",
      label: "Product Hunt live",
    },
  ];

  async function chartEvents(chartType: SqlPanel["chartType"]) {
    await renderReportEmail({
      snapshot: {
        ...snapshotOf([
          panel({
            id: "people",
            chartType,
            config: {
              xKey: "date",
              yKeys: ["people"],
              events: [{ date: "2026-10-12", label: "Role step first" }],
            },
          }),
        ]),
        keyDates,
      },
      panelData: new Map([
        ["people", { status: "rows" as const, rows, schema: [] }],
      ]),
    });
    return (
      mocks.renderReportChartSvg.mock.calls[0]?.[0] as
        | { events: Array<{ index: number; label: string }> }
        | undefined
    )?.events;
  }

  it("draws the dashboard's key dates next to the panel's own events", async () => {
    expect(await chartEvents("line")).toEqual([
      { index: 0, label: "Role step first" },
      { index: 2, label: "Product Hunt live" },
    ]);
  });

  it("leaves key dates off charts that do not draw events", async () => {
    expect(await chartEvents("pie")).toEqual([]);
  });
});

describe("renderReportEmail data notes", () => {
  const rows = [
    { date: "2026-10-08", failures: 3 },
    { date: "2026-10-09", failures: 20 },
    { date: "2026-10-13", failures: 40 },
    { date: "2026-10-14", failures: 4 },
  ];

  async function render(
    chartType: SqlPanel["chartType"],
    notes = [SETUP_INCIDENT],
    { xKey = "date", panelRows = rows as Array<Record<string, unknown>> } = {},
  ) {
    return renderReportEmail({
      snapshot: {
        ...snapshotOf([
          panel({
            id: "failures",
            chartType,
            config: { xKey, yKeys: ["failures"] },
          }),
        ]),
        generatedAt: "2026-10-30T00:00:00.000Z",
        dataNotesByPanel: { failures: notes },
      },
      panelData: new Map([
        ["failures", { status: "rows" as const, rows: panelRows, schema: [] }],
      ]),
    });
  }

  it("shades a time chart over the note's days and spells the note out under it", async () => {
    const email = await render("line");
    expect(mocks.renderReportChartSvg.mock.calls[0]?.[0]).toMatchObject({
      bands: [
        {
          label: "Builder.io account setup failures",
          runs: [
            { startIndex: 1, endIndex: 2, startEdge: true, endEdge: true },
          ],
        },
      ],
    });
    expect(email.html).toContain(
      "<strong>Builder.io account setup failures</strong>",
    );
    expect(email.html).toContain("a deploy on Oct 13 fixed it.");
    expect(email.text).toContain("! Builder.io account setup failures (Oct 9");
  });

  it("shades only the note's rows on a chart sorted by something other than date, under one title", async () => {
    await render("bar", [SETUP_INCIDENT], {
      panelRows: [
        { date: "2026-10-09", failures: 20 },
        { date: "2026-10-01", failures: 3 },
        { date: "2026-10-13", failures: 40 },
      ],
    });
    expect(mocks.renderReportChartSvg.mock.calls[0]?.[0]).toMatchObject({
      bands: [
        {
          label: "Builder.io account setup failures",
          runs: [
            { startIndex: 0, endIndex: 0, startEdge: true, endEdge: true },
            { startIndex: 2, endIndex: 2, startEdge: true, endEdge: true },
          ],
        },
      ],
    });
  });

  it("writes a note that falls between the chart's dates under it, without a band", async () => {
    // The rows skip Oct 10–12, so no x value stands for those days.
    const email = await render("line", [
      { ...SETUP_INCIDENT, startDate: "2026-10-10", endDate: "2026-10-12" },
    ]);
    expect(mocks.renderReportChartSvg.mock.calls[0]?.[0]).toMatchObject({
      bands: [],
    });
    expect(email.html).toContain(
      "<strong>Builder.io account setup failures</strong>",
    );
  });

  it("leaves off a note whose dates are outside the chart", async () => {
    const email = await render("line", [SKIPS_UNTRACKED]);
    expect(mocks.renderReportChartSvg.mock.calls[0]?.[0]).toMatchObject({
      bands: [],
    });
    expect(email.html).not.toContain("Onboarding step skips not tracked");
  });

  it("spells a time chart's note out once and leaves off recent notes outside its dates", async () => {
    const earlier = {
      ...SETUP_INCIDENT,
      id: "note-earlier-outage",
      title: "Earlier outage",
      startDate: "2026-10-01",
      endDate: "2026-10-03",
    };
    const email = await render("line", [SETUP_INCIDENT, earlier]);
    expect(
      email.html.split("<strong>Builder.io account setup failures</strong>"),
    ).toHaveLength(2);
    expect(
      email.text.split("! Builder.io account setup failures"),
    ).toHaveLength(2);
    expect(email.html).not.toContain("Earlier outage");
  });

  it("lists recent notes under a chart whose x axis is numbers, not dates", async () => {
    const email = await render("line", [CONNECT_UNDERCOUNT], {
      xKey: "hour",
      panelRows: [
        { hour: 9, failures: 3 },
        { hour: 10, failures: 20 },
        { hour: 11, failures: 4 },
      ],
    });
    expect(mocks.renderReportChartSvg.mock.calls[0]?.[0]).toMatchObject({
      bands: [],
    });
    expect(email.html).toContain(
      "<strong>Connect clicks undercounted</strong>",
    );
  });

  it("lists recent notes under charts without a date axis", async () => {
    const email = await render("metric", [SETUP_INCIDENT, SKIPS_UNTRACKED]);
    expect(email.html).toContain("Builder.io account setup failures");
    expect(email.html).not.toContain("Onboarding step skips not tracked");
  });

  it.each(["metric", "pie"] as const)(
    "lists the notes in the report's time range under a %s chart",
    async (chartType) => {
      const listsIncident = async (timeRange: string) => {
        const email = await renderReportEmail({
          snapshot: {
            ...snapshotOf([
              panel({
                id: "failures",
                chartType,
                sql: "SELECT date, count(*) AS failures FROM events WHERE event_name = 'builder_connect_failed' AND ('{{timeRange}}' = '30d' AND date >= CURRENT_DATE - 30 OR '{{timeRange}}' = '90d' AND date >= CURRENT_DATE - 90) GROUP BY date",
                config: { xKey: "date", yKeys: ["failures"] },
              }),
            ]),
            filters: { f_timeRange: timeRange },
            generatedAt: "2026-12-01T12:00:00.000Z",
            dataNotesByPanel: { failures: [SETUP_INCIDENT] },
          },
          panelData: new Map([
            ["failures", { status: "rows" as const, rows, schema: [] }],
          ]),
        });
        return email.html.includes("Builder.io account setup failures");
      };
      expect(await listsIncident("90d")).toBe(true);
      expect(await listsIncident("30d")).toBe(false);
    },
  );
});

describe("renderReportEmail tiles, tables and callouts", () => {
  async function renderOne(
    overrides: Partial<SqlPanel>,
    rows: Array<Record<string, unknown>>,
  ) {
    return renderReportEmail({
      snapshot: snapshotOf([panel({ id: "p", ...overrides })]),
      panelData: new Map([
        ["p", { status: "rows" as const, rows, schema: [] }],
      ]),
    });
  }

  it("writes a tile's change from the period before under its value", async () => {
    const rendered = await renderOne(
      { chartType: "metric", config: { yKey: "value", comparison: {} } },
      [{ value: 170, previous_value: 588, period: "the 7 days before" }],
    );

    expect(rendered.html).toContain(
      'color:#b91c1c;font-weight:600;font-variant-numeric:tabular-nums;">↘ 71%</span> vs 588, the 7 days before</p>',
    );
    expect(rendered.html).toContain("background:#fef2f2;");
    expect(rendered.text).toContain(
      "170\n↘ 71% vs 588, the 7 days before (worse)",
    );
  });

  it("colors a tile's change by its better direction and format", async () => {
    const slower = await renderOne(
      {
        chartType: "metric",
        config: { yFormatter: "duration", comparison: { better: "lower" } },
      },
      [{ seconds: 172800, previous_value: 129600 }],
    );
    expect(slower.html).toContain("color:#b91c1c;");
    expect(slower.text).toContain(
      "2 days\n↗ 12 hours vs 36 hours, the period before (worse)",
    );

    const share = await renderOne(
      {
        chartType: "metric",
        config: {
          yFormatter: "percent",
          comparison: { label: "last week" },
        },
      },
      [{ share: 0.53, previous_value: 0.5 }],
    );
    expect(share.html).toContain("color:#047857;");
    expect(share.text).toContain("↗ 3 pts vs 50.00%, last week (better)");

    const steady = await renderOne(
      {
        chartType: "metric",
        config: { comparison: { better: "neither" } },
      },
      [{ runs: 15, previous_value: 10 }],
    );
    expect(steady.html).toContain("color:#4b5563;");
    expect(steady.text).toContain("↗ 50% vs 10, the period before");
    expect(steady.text).not.toContain("(better)");
  });

  it("leaves the comparison off a tile without a previous value", async () => {
    const rendered = await renderOne(
      { chartType: "metric", config: { comparison: {} } },
      [{ value: 170 }],
    );

    expect(rendered.html).toContain(">170</p>");
    expect(rendered.html).not.toContain(" vs ");
  });

  it("right-aligns number cells in tabular figures under one-line headers", async () => {
    const rendered = await renderOne(
      {
        config: {
          columns: [
            { key: "repo", label: "Repository" },
            { key: "wait", label: "Waiting for" },
            { key: "prs", label: "Open PRs" },
          ],
        },
      },
      [
        { repo: "agent-native", wait: "4.8 days", prs: 1234 },
        { repo: "toolkit", wait: "3 min", prs: 7 },
      ],
    );

    const nowrapHead =
      "padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:12px;font-weight:600;color:#6b7280;white-space:nowrap;";
    expect(rendered.html).toContain(
      `<th style="${nowrapHead}text-align:left;">Repository</th>`,
    );
    expect(rendered.html).toContain(
      `<th style="${nowrapHead}text-align:right;">Waiting for</th>`,
    );
    const numberCell =
      "padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;";
    expect(rendered.html).toContain(`<td style="${numberCell}">4.8 days</td>`);
    expect(rendered.html).toContain(`<td style="${numberCell}">1,234</td>`);
    expect(rendered.html).toContain(
      '<td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;">agent-native</td>',
    );
    expect(rendered.text).toContain("agent-native | 4.8 days | 1,234");
  });

  it("lists callout rows with a severity icon each and no tinted boxes", async () => {
    const rendered = await renderOne({ chartType: "callout" }, [
      { severity: "critical", message: "main is failing" },
      { severity: "warning", message: "3 PRs wait on review" },
      { severity: "note", message: "All caught up" },
    ]);

    expect(rendered.html).toContain('aria-label="Critical"');
    expect(rendered.html).toContain('aria-label="Warning"');
    expect(rendered.html).toContain('aria-label="Info"');
    expect(rendered.html).toContain("background:#dc2626;color:#ffffff;");
    expect(rendered.html).toContain("background:#b45309;color:#ffffff;");
    expect(rendered.html).toContain("background:#0369a1;color:#ffffff;");
    expect(rendered.html.match(/border-top:1px solid #e5e7eb;/g)).toHaveLength(
      4,
    );
    expect(rendered.html).not.toContain("#fef2f2");
    expect(rendered.html).not.toContain("#fffbeb");
    expect(rendered.text).toContain(
      "CRITICAL: main is failing\nWARNING: 3 PRs wait on review\nINFO: All caught up",
    );
  });

  it("renders the links in callout rows, safely", async () => {
    const rendered = await renderOne({ chartType: "callout" }, [
      {
        severity: "warning",
        message:
          "[#8067](https://github.com/o/r/pull/8067) waits on **you**; see [open PRs](/dashboards/prs)",
      },
      {
        severity: "info",
        message: "[run](javascript:alert(1)) <img src=x onerror=alert(1)>",
      },
    ]);

    expect(rendered.html).toContain(
      '<a href="https://github.com/o/r/pull/8067" style="color:#111827;text-decoration:underline;">#8067</a> waits on <strong>you</strong>; see <a href="https://analytics.example.test/dashboards/prs" style="color:#111827;text-decoration:underline;">open PRs</a>',
    );
    expect(rendered.html).not.toContain('href="javascript:');
    expect(rendered.html).not.toContain("<img src=x");
    expect(rendered.html).toContain("run &lt;img src=x onerror=alert(1)&gt;");
  });
});
