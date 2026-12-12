import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  members: new Set<string>(),
  sourceRows: [] as { metadata_json: string }[],
  execute: vi.fn(),
}));

vi.mock("@agent-native/core/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/db")>()),
  getDbExec: () => ({ execute: mocks.execute }),
}));

vi.mock("@agent-native/core/org", () => ({
  isOrgMember: async (orgId: string, email: string) =>
    mocks.members.has(`${orgId}:${email}`),
}));

import { runWithRequestContext } from "@agent-native/core/server/request-context";

import {
  analyticsChartBlockRaw,
  type AnalyticsChartData,
} from "../../shared/analytics-chart-block.js";
import {
  analyticsChartDashboardIds,
  analyticsChartsInBody,
  chartTagNamesDashboard,
} from "../../shared/analytics-charts-in-body.js";
import {
  assertAnalyticsSourcesFitAudience,
  assertAnalyticsTablesFitAudience,
  assertAnalyticsTablesFitSharingChange,
  assertAnalyticsTablesFitSharingChanges,
  collectionRowPagesAudience,
  sharesAudience,
} from "./analytics-chart-sharing.js";

beforeEach(() => {
  mocks.members = new Set(["org_1:colleague@example.test"]);
  mocks.sourceRows = [];
  mocks.execute.mockReset();
  mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => ({
    rows: sql.includes("content_database_sources") ? mocks.sourceRows : [],
  }));
});

function chart(
  type: "line" | "table",
  visibility: "private" | "org" | "public",
  title = "Accounts",
): AnalyticsChartData {
  return {
    dashboard: {
      id: `dash-${title.toLowerCase()}`,
      title,
      url: "https://analytics.example.test/dashboards/accounts",
      visibility,
    },
    panel: {
      id: "p1",
      title: "Top accounts",
      type,
      fingerprint: "0123456789ab",
      url: "https://analytics.example.test/dashboards/accounts?tile=p1",
    },
    filters: {},
    columns: type === "table" ? ["Account", "Seats"] : ["week", "Seats"],
    rows: type === "table" ? [["Acme", 12]] : [["2026-10-05", 12]],
    chart: {},
    truncated: false,
    capturedAt: "2026-11-07T16:40:00.000Z",
  };
}

function body(...charts: AnalyticsChartData[]): string {
  return [
    "Intro paragraph.",
    ...charts.map((data, index) =>
      analyticsChartBlockRaw(`analytics-chart-0000000${index}`, data),
    ),
    "Closing paragraph.",
  ].join("\n\n");
}

/** A chart tag whose numbers are there but whose dashboard isn't. */
function withoutDashboard(data: AnalyticsChartData): string {
  return body(data).replace(/ dashboard=\{\{[^}]*\}\}/, "");
}

describe("analyticsChartsInBody", () => {
  it("finds every chart in a page body with its numbers", async () => {
    const { charts, unreadable } = await analyticsChartsInBody(
      body(chart("line", "org"), chart("table", "private", "Customers")),
    );
    expect(charts.map((found) => found.panel.type)).toEqual(["line", "table"]);
    expect(charts[1]?.rows).toEqual([["Acme", 12]]);
    expect(unreadable).toBe(0);
  });

  it("reads a body without charts as none, without parsing it", async () => {
    const none = { charts: [], unreadable: 0 };
    await expect(analyticsChartsInBody("Just text.")).resolves.toEqual(none);
    await expect(analyticsChartsInBody(null)).resolves.toEqual(none);
  });

  it("counts a chart tag that doesn't read as one", async () => {
    const content = withoutDashboard(chart("table", "org"));
    expect(content).toContain("Acme");
    expect(content).not.toContain("dashboard=");
    await expect(analyticsChartsInBody(content)).resolves.toEqual({
      charts: [],
      unreadable: 1,
    });
  });
});

describe("analyticsChartDashboardIds", () => {
  it("names each dashboard a page holds charts from once", async () => {
    const content = body(
      chart("line", "org"),
      chart("table", "private", "Customers"),
      chart("line", "org"),
    );
    await expect(analyticsChartDashboardIds(content)).resolves.toEqual([
      "dash-accounts",
      "dash-customers",
    ]);
    await expect(analyticsChartDashboardIds("Just text.")).resolves.toEqual([]);
  });

  it("reads a tag written in another form the way the editor does", async () => {
    const content = body(chart("line", "org")).replace(
      ' dashboard={{\n  "id": "dash-accounts",',
      " title='Quarter' dashboard={{\n  id: 'dash-accounts',",
    );
    expect(content).toContain("id: 'dash-accounts'");
    await expect(analyticsChartDashboardIds(content)).resolves.toEqual([
      "dash-accounts",
    ]);
  });

  it("isn't fooled by an earlier attribute that quotes a dashboard", async () => {
    const content = body(chart("line", "org")).replace(
      " dashboard={{",
      ' summary={"See dashboard={{\\"id\\": \\"dash-other\\"}}"} dashboard={{',
    );
    await expect(analyticsChartDashboardIds(content)).resolves.toEqual([
      "dash-accounts",
    ]);
  });

  it("skips tags with no usable dashboard id and tags in code", async () => {
    const badId = body(chart("line", "org")).replace(
      '"id": "dash-accounts"',
      '"id": "not an id"',
    );
    const inCode = ["```mdx", body(chart("line", "org")), "```"].join("\n");
    await expect(analyticsChartDashboardIds(badId)).resolves.toEqual([]);
    await expect(
      analyticsChartDashboardIds(withoutDashboard(chart("line", "org"))),
    ).resolves.toEqual([]);
    await expect(analyticsChartDashboardIds(inCode)).resolves.toEqual([]);
  });
});

describe("chartTagNamesDashboard", () => {
  it("finds a dashboard among a page's chart tags", async () => {
    const content = body(
      chart("line", "org"),
      chart("table", "private", "Customers"),
    );
    await expect(
      chartTagNamesDashboard(content, "dash-customers"),
    ).resolves.toBe(true);
    await expect(chartTagNamesDashboard(content, "dash-other")).resolves.toBe(
      false,
    );
  });

  it("reads a tag in another form the long way", async () => {
    const content = [
      "Write `<AnalyticsChart>` to keep a chart.",
      body(chart("line", "org")).replace(
        " dashboard={{",
        " title='Quarter' dashboard={{",
      ),
    ].join("\n\n");
    await expect(
      chartTagNamesDashboard(content, "dash-accounts"),
    ).resolves.toBe(true);
    await expect(
      chartTagNamesDashboard(
        "Write `<AnalyticsChart>` to keep a chart.",
        "dash-accounts",
      ),
    ).resolves.toBe(false);
  });
});

describe("sharesAudience", () => {
  it("counts colleagues and the organization's groups as the organization", async () => {
    await expect(sharesAudience("org_1", [])).resolves.toBe("private");
    await expect(
      sharesAudience("org_1", [
        { principalType: "user", principalId: "colleague@example.test" },
        { principalType: "group", principalId: "grp_1" },
        { principalType: "org", principalId: "org_1" },
      ]),
    ).resolves.toBe("org");
  });

  it("counts anyone outside the organization as everyone", async () => {
    for (const share of [
      { principalType: "user", principalId: "guest@elsewhere.test" },
      { principalType: "org", principalId: "org_2" },
      { principalType: "link", principalId: "anyone" },
    ]) {
      await expect(
        sharesAudience("org_1", [
          { principalType: "user", principalId: "colleague@example.test" },
          share,
        ]),
      ).resolves.toBe("public");
    }
    await expect(
      sharesAudience(null, [
        { principalType: "user", principalId: "colleague@example.test" },
      ]),
    ).resolves.toBe("public");
  });

  it("checks a personal page's shares against the caller's organization", async () => {
    const colleague = [
      { principalType: "user", principalId: "colleague@example.test" },
    ];
    await expect(
      runWithRequestContext(
        { userEmail: "owner@example.test", orgId: "org_1" },
        () => sharesAudience(null, colleague),
      ),
    ).resolves.toBe("org");
  });
});

describe("assertAnalyticsTablesFitAudience", () => {
  it("refuses to share a page wider than a table's dashboard", async () => {
    await expect(
      assertAnalyticsTablesFitAudience(
        body(chart("table", "private", "Customers")),
        "org",
      ),
    ).rejects.toMatchObject({
      errorCode: "analytics_table_wider_than_dashboard",
      statusCode: 409,
      message: expect.stringContaining("the Customers dashboard"),
    });
    await expect(
      assertAnalyticsTablesFitAudience(body(chart("table", "org")), "public"),
    ).rejects.toMatchObject({
      errorCode: "analytics_table_wider_than_dashboard",
    });
  });

  it("lets a page go as wide as its tables' dashboards", async () => {
    await expect(
      assertAnalyticsTablesFitAudience(body(chart("table", "org")), "org"),
    ).resolves.toBeUndefined();
  });

  it("leaves charts and metrics to the share dialog's warning", async () => {
    await expect(
      assertAnalyticsTablesFitAudience(
        body(chart("line", "private")),
        "public",
      ),
    ).resolves.toBeUndefined();
  });

  it("counts sharing a private page with someone as opening it to the organization", async () => {
    const content = body(chart("table", "private"));
    await expect(
      assertAnalyticsTablesFitSharingChange({
        resource: { content, visibility: "private" },
        change: { kind: "grant" },
      }),
    ).rejects.toMatchObject({
      errorCode: "analytics_table_wider_than_dashboard",
    });
    await expect(
      assertAnalyticsTablesFitSharingChange({
        resource: {
          content: body(chart("table", "org")),
          visibility: "private",
        },
        change: { kind: "grant" },
      }),
    ).resolves.toBeUndefined();
    await expect(
      assertAnalyticsTablesFitSharingChange({
        resource: {
          content: body(chart("table", "org")),
          visibility: "public",
        },
        change: { kind: "grant" },
      }),
    ).rejects.toMatchObject({
      errorCode: "analytics_table_wider_than_dashboard",
    });
  });

  it("refuses to widen a page holding a chart tag that doesn't read", async () => {
    const content = withoutDashboard(chart("line", "public"));
    await expect(
      assertAnalyticsTablesFitAudience(content, "org"),
    ).rejects.toMatchObject({
      errorCode: "analytics_chart_unreadable",
      statusCode: 409,
    });
    await expect(
      assertAnalyticsTablesFitAudience(content, "private"),
    ).resolves.toBeUndefined();
  });

  it("works out the audience only for a page holding charts", async () => {
    const audience = vi.fn(async () => "public" as const);
    await expect(
      assertAnalyticsTablesFitAudience("Just text.", audience),
    ).resolves.toBeUndefined();
    expect(audience).not.toHaveBeenCalled();
    await expect(
      assertAnalyticsTablesFitAudience(body(chart("table", "org")), audience),
    ).rejects.toMatchObject({
      errorCode: "analytics_table_wider_than_dashboard",
    });
  });

  it("never stops a page from going private", async () => {
    await expect(
      assertAnalyticsTablesFitAudience(
        body(chart("table", "private")),
        "private",
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertAnalyticsTablesFitAudience(undefined, "public"),
    ).resolves.toBeUndefined();
  });
});

describe("assertAnalyticsSourcesFitAudience", () => {
  function source(audience: string | null, title = "Accounts") {
    return {
      metadata_json: JSON.stringify({
        dashboard: { title },
        ...(audience ? { dashboardAudience: audience } : {}),
      }),
    };
  }

  it("refuses to open a collection wider than an Analytics source's dashboard", async () => {
    mocks.sourceRows = [source("private")];
    await expect(
      assertAnalyticsSourcesFitAudience("doc_1", "org"),
    ).rejects.toMatchObject({
      errorCode: "analytics_source_wider_than_dashboard",
      message: expect.stringContaining("the Accounts dashboard"),
    });
  });

  it("lets a collection open as widely as its dashboards", async () => {
    mocks.sourceRows = [source("org"), source("public", "Traffic")];
    await expect(
      assertAnalyticsSourcesFitAudience("doc_1", "org"),
    ).resolves.toBeUndefined();
  });

  it("counts a source with no recorded audience as the narrowest", async () => {
    mocks.sourceRows = [source(null)];
    await expect(
      assertAnalyticsSourcesFitAudience("doc_1", "org"),
    ).rejects.toMatchObject({
      errorCode: "analytics_source_wider_than_dashboard",
    });
  });

  it("works out the audience only for a collection with an Analytics source", async () => {
    const audience = vi.fn(async () => "public" as const);
    await expect(
      assertAnalyticsSourcesFitAudience("doc_1", audience),
    ).resolves.toBeUndefined();
    expect(audience).not.toHaveBeenCalled();
  });

  it("checks the collection when its sharing changes", async () => {
    mocks.sourceRows = [source("org")];
    await expect(
      assertAnalyticsTablesFitSharingChange({
        resource: { id: "doc_1", visibility: "private" },
        change: { kind: "visibility", visibility: "public" },
      }),
    ).rejects.toMatchObject({
      errorCode: "analytics_source_wider_than_dashboard",
    });
  });
});

describe("collectionRowPagesAudience", () => {
  function rowPages(
    pages: { id: string; visibility: string }[],
    shares: {
      resource_id: string;
      principal_type: string;
      principal_id: string;
    }[] = [],
  ) {
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => ({
      rows: sql.includes("FROM documents p")
        ? pages.map((page) => ({ ...page, org_id: "org_1" }))
        : sql.includes("FROM document_shares s")
          ? shares
          : [],
    }));
  }

  it("is private when no row page is shared", async () => {
    rowPages([
      { id: "row_1", visibility: "private" },
      { id: "row_2", visibility: "private" },
    ]);
    await expect(collectionRowPagesAudience("doc_1")).resolves.toBe("private");
  });

  it("takes the widest row page's own visibility", async () => {
    rowPages([
      { id: "row_1", visibility: "org" },
      { id: "row_2", visibility: "private" },
    ]);
    await expect(collectionRowPagesAudience("doc_1")).resolves.toBe("org");
    rowPages([
      { id: "row_1", visibility: "org" },
      { id: "row_2", visibility: "public" },
    ]);
    await expect(collectionRowPagesAudience("doc_1")).resolves.toBe("public");
  });

  it("counts who a row page is shared with", async () => {
    rowPages(
      [{ id: "row_1", visibility: "private" }],
      [
        {
          resource_id: "row_1",
          principal_type: "user",
          principal_id: "colleague@example.test",
        },
      ],
    );
    await expect(collectionRowPagesAudience("doc_1")).resolves.toBe("org");
    rowPages(
      [{ id: "row_1", visibility: "private" }],
      [
        {
          resource_id: "row_1",
          principal_type: "user",
          principal_id: "outsider@elsewhere.test",
        },
      ],
    );
    await expect(collectionRowPagesAudience("doc_1")).resolves.toBe("public");
  });
});

describe("assertAnalyticsTablesFitSharingChanges", () => {
  const grant = { kind: "grant" as const };
  const pages = ["doc_1", "doc_2", "doc_3"].map((id) => ({
    id,
    orgId: "org_1",
    visibility: "private",
  }));

  function answer(found: {
    charted?: { id: string; content: string }[];
    sourced?: { page_id: string; metadata_json: string }[];
    shares?: {
      resource_id: string;
      principal_type: string;
      principal_id: string;
    }[];
  }) {
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => ({
      rows: sql.includes("FROM documents")
        ? (found.charted ?? [])
        : sql.includes("content_database_sources")
          ? (found.sourced ?? [])
          : sql.includes("FROM document_shares")
            ? (found.shares ?? [])
            : [],
    }));
  }

  it("reads only which pages hold charts or Analytics rows when none do", async () => {
    answer({});

    await expect(
      assertAnalyticsTablesFitSharingChanges({
        resources: pages,
        change: grant,
      }),
    ).resolves.toBeUndefined();
    expect(mocks.execute).toHaveBeenCalledTimes(2);
  });

  it("refuses when a table on one of them would reach past its dashboard", async () => {
    answer({
      charted: [
        { id: "doc_2", content: body(chart("table", "org", "Customers")) },
      ],
      shares: [
        {
          resource_id: "doc_2",
          principal_type: "user",
          principal_id: "outsider@example.test",
        },
      ],
    });

    await expect(
      assertAnalyticsTablesFitSharingChanges({
        resources: pages,
        change: grant,
      }),
    ).rejects.toMatchObject({
      errorCode: "analytics_table_wider_than_dashboard",
      message: expect.stringContaining("the Customers dashboard"),
    });
  });

  it("refuses for a row whose collection keeps rows from a narrower dashboard", async () => {
    answer({
      sourced: [
        {
          page_id: "doc_3",
          metadata_json: JSON.stringify({
            dashboard: { title: "Accounts" },
            dashboardAudience: "private",
          }),
        },
      ],
    });

    await expect(
      assertAnalyticsTablesFitSharingChanges({
        resources: pages,
        change: grant,
      }),
    ).rejects.toMatchObject({
      errorCode: "analytics_source_wider_than_dashboard",
    });
  });

  it("lets pages shared with colleagues keep tables from org dashboards", async () => {
    answer({
      charted: pages.map((page) => ({
        id: page.id,
        content: body(chart("table", "org")),
      })),
      shares: pages.map((page) => ({
        resource_id: page.id,
        principal_type: "user",
        principal_id: "colleague@example.test",
      })),
    });

    await expect(
      assertAnalyticsTablesFitSharingChanges({
        resources: pages,
        change: grant,
      }),
    ).resolves.toBeUndefined();
  });
});
