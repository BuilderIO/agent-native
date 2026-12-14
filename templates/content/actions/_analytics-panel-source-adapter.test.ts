import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requestAnalytics: vi.fn(),
  authorizeEmbedPage: vi.fn(),
  collectionRowPagesAudience: vi.fn(),
}));

vi.mock("../server/db/index.js", () => ({
  schema: { documentShares: { resourceId: "resource_id" } },
  getDb: () => ({
    select: () => ({ from: () => ({ where: async () => [] }) }),
  }),
}));

vi.mock("../server/lib/analytics-peer.js", () => ({
  requestAnalytics: mocks.requestAnalytics,
  analyticsLinkOrigins: () => ["https://analytics.example.test"],
}));

vi.mock("../server/lib/analytics-chart-sharing.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/analytics-chart-sharing.js")
  >()),
  collectionRowPagesAudience: mocks.collectionRowPagesAudience,
}));

vi.mock("./_embed-page-access.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./_embed-page-access.js")>()),
  authorizeEmbedPage: mocks.authorizeEmbedPage,
}));

import {
  analyticsJoinColumnProblem,
  analyticsMatchColumnProblem,
  analyticsPanelSourceName,
  analyticsPanelSourceTableFromInput,
  analyticsSourceStillFits,
  readAnalyticsPanelSource,
} from "./_analytics-panel-source-adapter";

const DASHBOARD = {
  id: "traffic",
  title: "Traffic",
  visibility: "org" as const,
};
const PANEL = {
  id: "articles",
  title: "Top articles",
  type: "table",
  fingerprint: "abcdef123456",
};
const COLUMNS = ["url", "pageviews", "published", "featured"];

function row(index: number) {
  return [
    `https://example.test/blog/${index}`,
    index * 10,
    `2026-11-${String((index % 28) + 1).padStart(2, "0")}`,
    index % 2 === 0,
  ];
}

function batch(offset: number, count: number, totalRows: number) {
  const end = offset + count;
  return {
    ok: true,
    data: {
      dashboard: DASHBOARD,
      panel: PANEL,
      filters: { timeRange: "30d" },
      filterSummary: "Range: Last 30 days",
      columns: COLUMNS,
      labels: { url: "URL", pageviews: "Pageviews" },
      rows: Array.from({ length: count }, (_, index) => row(offset + index)),
      offset,
      totalRows,
      nextOffset: end < totalRows ? end : null,
      truncated: false,
      resultFingerprint: "result-1",
      capturedAt: "2026-12-09T15:00:00.000Z",
    },
  };
}

beforeEach(() => {
  mocks.requestAnalytics.mockReset();
  mocks.authorizeEmbedPage.mockReset();
  mocks.authorizeEmbedPage.mockResolvedValue({
    visibility: "org",
    orgId: "org_1",
    authorityOrgId: "org_1",
  });
  mocks.collectionRowPagesAudience.mockReset();
  mocks.collectionRowPagesAudience.mockResolvedValue("private");
});

describe("readAnalyticsPanelSource", () => {
  it("reads every batch and types each column", async () => {
    mocks.requestAnalytics
      .mockResolvedValueOnce(batch(0, 1000, 1200))
      .mockResolvedValueOnce(batch(1000, 200, 1200));

    const read = await readAnalyticsPanelSource({
      sourceTable: "traffic/articles?timeRange=30d",
      limit: 5000,
      offset: 0,
      documentId: "doc_1",
    });

    expect(mocks.requestAnalytics).toHaveBeenCalledTimes(2);
    expect(mocks.requestAnalytics.mock.calls[1]).toEqual([
      "read-dashboard-panel-rows",
      {
        dashboardId: "traffic",
        panelId: "articles",
        filters: { timeRange: "30d" },
        offset: 1000,
        limit: 1000,
      },
      expect.anything(),
      expect.any(Number),
      "org_1",
    ]);
    expect(read.state).toBe("live");
    expect(read.entries).toHaveLength(1200);
    expect(read.fields).toEqual([
      { name: "url", label: "URL", type: "url", required: false },
      {
        name: "pageviews",
        label: "Pageviews",
        type: "number",
        required: false,
      },
      { name: "published", label: "Published", type: "date", required: false },
      {
        name: "featured",
        label: "Featured",
        type: "checkbox",
        required: false,
      },
    ]);
    expect(read.entries[3]).toEqual({
      id: "https://example.test/blog/3",
      model: "traffic/articles?timeRange=30d",
      title: "https://example.test/blog/3",
      urlPath: "",
      updatedAt: "2026-12-09T15:00:00.000Z",
      sourceValues: {
        url: "https://example.test/blog/3",
        pageviews: 30,
        published: { start: "2026-11-04", end: null, includeTime: false },
        featured: false,
      },
    });
    expect(read.metadata).toMatchObject({
      provider: "analytics",
      dashboardAudience: "org",
      totalRows: 1200,
      fetchedRowCount: 1200,
      rowKeyColumn: "url",
      hasMore: false,
    });
  });

  it("stops at the row cap and says more rows remain", async () => {
    mocks.requestAnalytics
      .mockResolvedValueOnce(batch(0, 1000, 9000))
      .mockResolvedValueOnce(batch(1000, 1000, 9000));

    const read = await readAnalyticsPanelSource({
      sourceTable: "traffic/articles",
      limit: 1500,
      offset: 0,
      documentId: "doc_1",
    });

    expect(read.entries).toHaveLength(1500);
    expect(read.metadata).toMatchObject({
      fetchedRowCount: 1500,
      totalRows: 9000,
      hasMore: true,
    });
  });

  it("numbers rows when no column tells them apart", async () => {
    const repeated = batch(0, 3, 3);
    repeated.data.columns = ["day", "signups"];
    repeated.data.rows = [
      ["2026-12-01", 4],
      ["2026-12-01", 4],
      ["2026-12-02", 5],
    ];
    mocks.requestAnalytics.mockResolvedValueOnce(repeated);

    const read = await readAnalyticsPanelSource({
      sourceTable: "traffic/articles",
      limit: 5000,
      offset: 0,
      documentId: "doc_1",
    });

    expect(read.entries.map((entry) => entry.id)).toEqual([
      "row-1",
      "row-2",
      "row-3",
    ]);
  });

  it("refuses a collection more people can open than the dashboard", async () => {
    mocks.authorizeEmbedPage.mockResolvedValue({
      visibility: "public",
      orgId: "org_1",
      authorityOrgId: "org_1",
    });
    mocks.requestAnalytics.mockResolvedValueOnce(batch(0, 10, 10));

    await expect(
      readAnalyticsPanelSource({
        sourceTable: "traffic/articles",
        limit: 5000,
        offset: 0,
        documentId: "doc_1",
      }),
    ).rejects.toThrow(/More people can open this collection/);
  });

  it("refuses when a row page reaches more people than the dashboard, and says how far the dashboard reaches", async () => {
    mocks.collectionRowPagesAudience.mockResolvedValue("public");
    mocks.requestAnalytics.mockResolvedValueOnce(batch(0, 10, 10));

    await expect(
      readAnalyticsPanelSource({
        sourceTable: "traffic/articles",
        limit: 5000,
        offset: 0,
        documentId: "doc_1",
      }),
    ).rejects.toMatchObject({
      errorCode: "analytics_source_too_wide",
      details: { dashboardAudience: "org" },
    });
    expect(mocks.collectionRowPagesAudience).toHaveBeenCalledWith("doc_1");
  });

  it("passes on Analytics' refusal", async () => {
    mocks.requestAnalytics.mockResolvedValueOnce({
      ok: false,
      code: "analytics_refused",
      message: "Analytics couldn't read this panel.",
    });

    await expect(
      readAnalyticsPanelSource({
        sourceTable: "traffic/articles",
        limit: 5000,
        offset: 0,
        documentId: "doc_1",
      }),
    ).rejects.toThrow("Analytics couldn't read this panel.");
  });

  it("refuses when the panel changes between batches", async () => {
    const changed = batch(1000, 10, 1010);
    changed.data.panel = { ...PANEL, fingerprint: "fedcba654321" };
    mocks.requestAnalytics
      .mockResolvedValueOnce(batch(0, 1000, 1010))
      .mockResolvedValueOnce(changed);

    await expect(
      readAnalyticsPanelSource({
        sourceTable: "traffic/articles",
        limit: 5000,
        offset: 0,
        documentId: "doc_1",
      }),
    ).rejects.toThrow(/changed while its rows were being read/);
  });

  it("refuses batches that come from different runs of the panel", async () => {
    const rerun = batch(1000, 10, 1010);
    rerun.data.resultFingerprint = "result-2";
    mocks.requestAnalytics
      .mockResolvedValueOnce(batch(0, 1000, 1010))
      .mockResolvedValueOnce(rerun);

    await expect(
      readAnalyticsPanelSource({
        sourceTable: "traffic/articles",
        limit: 5000,
        offset: 0,
        documentId: "doc_1",
      }),
    ).rejects.toMatchObject({ errorCode: "analytics_source_changed" });
  });

  it("keeps a later batch's note that rows were cut", async () => {
    const cut = batch(1000, 10, 1010);
    cut.data.truncated = true;
    mocks.requestAnalytics
      .mockResolvedValueOnce(batch(0, 1000, 1010))
      .mockResolvedValueOnce(cut);

    const read = await readAnalyticsPanelSource({
      sourceTable: "traffic/articles",
      limit: 5000,
      offset: 0,
      documentId: "doc_1",
    });

    expect(read.metadata).toMatchObject({ truncated: true });
  });

  it("refuses a source that names no panel", async () => {
    await expect(
      readAnalyticsPanelSource({
        sourceTable: "content_items",
        limit: 5000,
        offset: 0,
      }),
    ).rejects.toThrow(/doesn't name an Analytics panel/);
    expect(mocks.requestAnalytics).not.toHaveBeenCalled();
  });
});

describe("analyticsPanelSourceTableFromInput", () => {
  it("reads a copied panel link or a stored source", () => {
    expect(
      analyticsPanelSourceTableFromInput(
        "https://analytics.example.test/dashboards/traffic?tile=articles&f_timeRange=90d",
      ),
    ).toBe("traffic/articles?timeRange=90d");
    expect(analyticsPanelSourceTableFromInput("traffic/articles")).toBe(
      "traffic/articles",
    );
    expect(
      analyticsPanelSourceTableFromInput(
        "https://elsewhere.example.test/dashboards/traffic?tile=articles",
      ),
    ).toBeNull();
  });

  it("names the source after the panel", () => {
    expect(
      analyticsPanelSourceName({ panel: { title: " Top articles " } }),
    ).toBe("Top articles");
    expect(analyticsPanelSourceName(undefined)).toBeNull();
  });
});

describe("analyticsJoinColumnProblem", () => {
  const fields = [{ name: "url", type: "url", required: false }];

  it("names a match column the panel no longer has", () => {
    expect(
      analyticsJoinColumnProblem({
        metadata: { federation: { keyField: "page_path" } },
        fields,
        panelTitle: "Top articles",
      }),
    ).toBe(
      "The Top articles panel no longer has the page_path column this collection matches its rows on, so its rows stay as they were. Add the column back in Analytics, or remove this source and add the panel again with another match key.",
    );
  });

  it("passes a panel that still has the column, or a source with no match yet", () => {
    expect(
      analyticsJoinColumnProblem({
        metadata: { federation: { keyField: "url" } },
        fields,
        panelTitle: "Top articles",
      }),
    ).toBeNull();
    expect(
      analyticsJoinColumnProblem({
        metadata: {},
        fields,
        panelTitle: "Top articles",
      }),
    ).toBeNull();
  });
});

describe("analyticsSourceStillFits", () => {
  it("passes while the collection and its row pages reach no further than the dashboard", async () => {
    await expect(
      analyticsSourceStillFits({
        documentId: "doc_1",
        metadata: { dashboardAudience: "org", dashboard: { title: "Traffic" } },
      }),
    ).resolves.toBeNull();
  });

  it("names the dashboard when sharing widened while the panel was read", async () => {
    mocks.authorizeEmbedPage.mockResolvedValue({
      visibility: "public",
      orgId: "org_1",
      authorityOrgId: "org_1",
    });

    await expect(
      analyticsSourceStillFits({
        documentId: "doc_1",
        metadata: { dashboardAudience: "org", dashboard: { title: "Traffic" } },
      }),
    ).resolves.toMatch(/than the Traffic dashboard/);
  });

  it("counts a source with no recorded audience as the narrowest", async () => {
    await expect(
      analyticsSourceStillFits({ documentId: "doc_1", metadata: {} }),
    ).resolves.toMatch(/than the Analytics dashboard/);
  });
});

describe("analyticsMatchColumnProblem", () => {
  const fields = [{ name: "url", type: "url", required: false }];

  it("refuses a match key the panel doesn't have, naming the panel", () => {
    expect(
      analyticsMatchColumnProblem({
        fields,
        keyField: "page_path",
        metadata: { panel: { title: "Top articles" } },
      }),
    ).toBe(
      "The Top articles panel has no page_path column to match rows on. Pick one of its columns as the match key.",
    );
  });

  it("passes a key the panel has", () => {
    expect(
      analyticsMatchColumnProblem({ fields, keyField: "url", metadata: {} }),
    ).toBeNull();
  });
});
