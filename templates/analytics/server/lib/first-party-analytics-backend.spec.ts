import { lexAgentSql, readAgentSqlQuery } from "@agent-native/core/agent-sql";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { interpolate } from "../../app/pages/adhoc/sql-dashboard/interpolate.js";
import firstPartyDashboard from "../../seeds/dashboards/agent-native-templates-first-party.json";
import * as pushdown from "./first-party-analytics-pushdown.js";

const getScopedSettingRecord = vi.hoisted(() => vi.fn());
const getOrgSetting = vi.hoisted(() => vi.fn());
const putScopedSettingRecord = vi.hoisted(() => vi.fn());
const getBigQueryProjectId = vi.hoisted(() => vi.fn());
const runQuery = vi.hoisted(() => vi.fn());
const getBigQueryAccessToken = vi.hoisted(() => vi.fn());
const fetchGoogleWithRetry = vi.hoisted(() => vi.fn());
const execute = vi.hoisted(() => vi.fn());

vi.mock("./scoped-settings.js", () => ({
  getScopedSettingRecord,
  putScopedSettingRecord,
}));
vi.mock("@agent-native/core/settings", () => ({ getOrgSetting }));
vi.mock("./bigquery.js", () => ({
  getBigQueryProjectId,
  runQuery,
}));
vi.mock("./gcloud.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./gcloud.js")>()),
  fetchGoogleWithRetry,
  getBigQueryAccessToken,
}));
vi.mock("@agent-native/core/db", () => ({ getDbExec: () => ({ execute }) }));
vi.mock("./credentials-context.js", () => ({
  requireRequestCredentialContext: vi.fn(),
}));

import {
  backfillFirstPartyAnalyticsBatch,
  createFirstPartyAnalyticsInserter,
  FIRST_PARTY_ANALYTICS_BACKEND_SETTING,
  FirstPartyAnalyticsUnsupportedSqlError,
  getFirstPartyAnalyticsBackend,
  getFirstPartyAnalyticsBigQueryMetrics,
  getFirstPartyAnalyticsTable,
  insertFirstPartyAnalyticsRows,
  insertFirstPartyAnalyticsRowsWithResults,
  renderFirstPartyAnalyticsBigQueryRequestSql,
  renderFirstPartyAnalyticsBigQuerySql,
  queryFirstPartyAnalyticsInBigQuery,
  resetFirstPartyAnalyticsBackendCacheForTests,
  saveFirstPartyAnalyticsBackend,
} from "./first-party-analytics-backend.js";

describe("first-party BigQuery execution metadata", () => {
  it.each([true, false])(
    "preserves the provider partial flag %s without requiring truncation",
    async (partial) => {
      const result = {
        rows: [{ record: "first", total_matching: 1 }],
        schema: [{ name: "record", type: "STRING" }],
        bytesProcessed: 4096,
        partial,
        truncated: false,
      };
      runQuery.mockResolvedValue(result);
      await expect(
        queryFirstPartyAnalyticsInBigQuery("SELECT 1", [], {
          projectId: "example-project",
          datasetId: "analytics",
          tableId: "example_events",
          fullyQualified: "example-project.analytics.example_events",
        }),
      ).resolves.toEqual(result);
    },
  );

  it.each([false, true])(
    "forwards the byte cap and preserves runQuery metadata on app cache hit %s",
    async (cached) => {
      const result = {
        rows: [{ n: 1 }],
        schema: [{ name: "n", type: "INTEGER" }],
        bytesProcessed: 4096,
        cached,
        providerCacheHit: false,
        fetchedAt: "2026-10-14T12:00:00.000Z",
        truncated: false,
      };
      runQuery.mockResolvedValue(result);
      await expect(
        queryFirstPartyAnalyticsInBigQuery(
          "SELECT 1 AS n",
          [],
          {
            projectId: "example-project",
            datasetId: "analytics",
            tableId: "example_events",
            fullyQualified: "example-project.analytics.example_events",
          },
          { maxBytesBilled: 50_000_000_000 },
        ),
      ).resolves.toEqual(result);
      expect(runQuery).toHaveBeenCalledTimes(1);
      expect(runQuery).toHaveBeenCalledWith(expect.any(String), {
        maxBytesBilled: 50_000_000_000,
      });
      expect(fetchGoogleWithRetry).not.toHaveBeenCalled();
      expect(execute).not.toHaveBeenCalled();
    },
  );

  it("marks a result that filled the row LIMIT as truncated", async () => {
    runQuery.mockResolvedValue({
      rows: Array.from({ length: 5000 }, (_, n) => ({ n })),
      schema: [{ name: "n", type: "INTEGER" }],
      truncated: false,
    });
    await expect(
      queryFirstPartyAnalyticsInBigQuery("SELECT n", [], {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "example_events",
        fullyQualified: "example-project.analytics.example_events",
      }),
    ).resolves.toMatchObject({ truncated: true });
  });

  it("passes a resumable query's deadline to runQuery", async () => {
    runQuery.mockResolvedValue({ rows: [], schema: [] });
    const deadline = new AbortController();
    await queryFirstPartyAnalyticsInBigQuery(
      "SELECT 1 AS n",
      [],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "example_events",
        fullyQualified: "example-project.analytics.example_events",
      },
      { timeoutMs: 20_000, resumeAfter: deadline.signal },
    );
    const resumeAfter = runQuery.mock.calls[0]?.[1]?.resumeAfter as
      | AbortSignal
      | undefined;
    expect(resumeAfter?.aborted).toBe(false);
    deadline.abort();
    expect(resumeAfter?.aborted).toBe(true);
  });
});

beforeEach(() => {
  getScopedSettingRecord.mockReset();
  getOrgSetting.mockReset();
  putScopedSettingRecord.mockReset();
  getBigQueryProjectId.mockReset();
  runQuery.mockReset();
  getBigQueryAccessToken.mockReset();
  fetchGoogleWithRetry.mockReset();
  execute.mockReset();
  resetFirstPartyAnalyticsBackendCacheForTests();
  getScopedSettingRecord.mockResolvedValue({
    sink: "dual",
    table: "builder-3b0a2.analytics.first_party_analytics_events_raw",
  });
  getOrgSetting.mockResolvedValue({
    sink: "dual",
    table: "builder-3b0a2.analytics.first_party_analytics_events_raw",
  });
  putScopedSettingRecord.mockResolvedValue(undefined);
  getBigQueryProjectId.mockResolvedValue("builder-3b0a2");
  getBigQueryAccessToken.mockResolvedValue("test-token");
  fetchGoogleWithRetry.mockImplementation((url, init) => fetch(url, init));
});

describe("event predicate pushdown", () => {
  const table = {
    projectId: "example-project",
    datasetId: "analytics",
    tableId: "events",
    fullyQualified: "example-project.analytics.events",
  };
  const source =
    "(SELECT * FROM analytics_events WHERE org_id = 'org' AND event_date <= DATE '2026-10-09') AS e";
  describe.each([
    ["total-signups", 0],
    ["wau-over-time", 6],
  ] as const)("seed panel %s", (panelId, lookbackDays) => {
    it.each(["", "all", "7d", "30d", "90d", "180d", "365d", "custom"])(
      "pushes the rendered %s time range without changing the outer SQL",
      (timeRange) => {
        const panel = firstPartyDashboard.panels.find(
          (panel) => panel.id === panelId,
        )!;
        const sql = interpolate(panel.sql, {
          timeRange,
          timeRangeStart: "2026-09-01",
          timeRangeEnd: "2026-09-30",
          emailFilter: "all",
          appFilter: "all",
        }).replace(/FROM analytics_events/g, `FROM ${source}`);
        const spy = vi
          .spyOn(pushdown, "firstPartyEventPushdownPredicates")
          .mockReturnValue([]);
        let baseline: string;
        try {
          baseline = renderFirstPartyAnalyticsBigQuerySql(sql, [], table);
        } finally {
          spy.mockRestore();
        }
        const rendered = renderFirstPartyAnalyticsBigQuerySql(sql, [], table);
        const dedupe =
          " QUALIFY ROW_NUMBER() OVER (PARTITION BY id ORDER BY received_at DESC) = 1";
        const baselineSplit = baseline.indexOf(dedupe);
        const renderedSplit = rendered.indexOf(dedupe);
        expect(baselineSplit).toBeGreaterThan(0);
        expect(renderedSplit).toBeGreaterThan(baselineSplit);
        expect(rendered.slice(renderedSplit)).toBe(
          baseline.slice(baselineSplit),
        );
        expect(rendered.slice(0, baselineSplit)).toBe(
          baseline.slice(0, baselineSplit),
        );
        const added = rendered.slice(baselineSplit, renderedSplit);
        expect(added).toContain(
          "AND (event_date <= CAST ( CURRENT_DATE ( ) AS DATE ))",
        );
        if (timeRange === "custom") {
          expect(added).toContain(
            lookbackDays
              ? "AND (event_date >= CAST ( DATE_SUB ( CAST ( '2026-09-01' AS DATE ) , INTERVAL 6 DAY ) AS DATE ))"
              : "AND (event_date >= DATE '2026-09-01')",
          );
          expect(added).toContain("AND (event_date <= DATE '2026-09-30')");
        } else if (timeRange === "" || timeRange === "all") {
          expect(added).not.toContain("event_date >=");
        } else {
          const days = Number(timeRange.slice(0, -1)) + lookbackDays;
          expect(added).toContain(
            `AND (event_date >= CAST ( DATE_SUB ( CURRENT_DATE ( ) , INTERVAL ${days} DAY ) AS DATE ))`,
          );
        }
        expect(added).not.toMatch(/\b(?:OR|TRUE|FALSE)\b/);
        expect(runQuery).not.toHaveBeenCalled();
        expect(fetchGoogleWithRetry).not.toHaveBeenCalled();
      },
    );
  });
  it.each([
    "event_date >= DATE '2026-10-08' AND event_name = 'http.response'",
    "e.event_date BETWEEN DATE '2026-10-08' AND DATE '2026-10-09' AND e.event_name IN ('agent_run_terminal', 'http.response')",
    "(event_date >= DATE(TIMESTAMP('2026-10-09T00:00:00Z'))) AND (event_name = 'agent_run_terminal')",
  ])("pushes invariant conjuncts before QUALIFY: %s", (predicate) => {
    const rendered = renderFirstPartyAnalyticsBigQuerySql(
      `SELECT id FROM ${source} WHERE ${predicate}`,
      [],
      table,
    );
    const inner = rendered.slice(0, rendered.indexOf(" QUALIFY"));
    expect(inner).toMatch(/AND \(event_date/);
    expect(inner).toMatch(/AND \(event_name/);
    expect(rendered.slice(rendered.indexOf(" QUALIFY"))).toContain(predicate);
  });
  it.each([
    "event_name = 'http.response' OR app = 'analytics'",
    "NOT (event_name = 'http.response')",
    "event_date >= received_at",
    "event_date >= DATE(timestamp)",
    "event_name = CAST(timestamp AS STRING)",
    "other.event_name = 'http.response'",
    "event_name = (SELECT event_name FROM analytics_events WHERE org_id = 'org')",
  ])("does not infer unsafe predicates: %s", (predicate) => {
    const rendered = renderFirstPartyAnalyticsBigQuerySql(
      `SELECT id FROM ${source} WHERE ${predicate}`,
      [],
      table,
    );
    expect(rendered.slice(0, rendered.indexOf(" QUALIFY"))).not.toMatch(
      /AND \(event_(date|name)/,
    );
  });
  it("leaves mutable payload predicates outside deduplication", () => {
    const rendered = renderFirstPartyAnalyticsBigQuerySql(
      `SELECT id FROM ${source} WHERE event_name = 'http.response' AND JSON_VALUE(properties, '$.status') = '500'`,
      [],
      table,
    );
    expect(rendered.slice(0, rendered.indexOf(" QUALIFY"))).not.toContain(
      "JSON_VALUE",
    );
    expect(rendered).toContain("JSON_VALUE(properties, '$.status') = '500'");
  });
  it("does not push a joined source's predicates", () => {
    const rendered = renderFirstPartyAnalyticsBigQuerySql(
      `SELECT e.id FROM ${source} JOIN analytics_user_days u ON e.id = u.user_key WHERE e.event_name = 'http.response'`,
      [],
      table,
    );
    expect(rendered.slice(0, rendered.indexOf(" QUALIFY"))).not.toContain(
      "AND (event_name",
    );
  });
  it("does not mistake a quoted alias for a clause before OR", () => {
    const rendered = renderFirstPartyAnalyticsBigQuerySql(
      `SELECT id FROM ${source.replace("AS e", 'AS "order"')} WHERE event_name = 'a' AND "order".app = 'analytics' OR event_name = 'b'`,
      [],
      table,
    );
    expect(rendered.slice(0, rendered.indexOf(" QUALIFY"))).not.toContain(
      "AND (event_name",
    );
  });
  it("pushes invariant predicates qualified by a quoted keyword alias", () => {
    const rendered = renderFirstPartyAnalyticsBigQuerySql(
      `SELECT "order".id FROM ${source.replace("AS e", 'AS "order"')} WHERE "order".event_name = 'http.response' AND "order".event_date >= DATE '2026-10-09'`,
      [],
      table,
    );
    const inner = rendered.slice(0, rendered.indexOf(" QUALIFY"));
    expect(inner).toContain("AND (event_name = 'http.response')");
    expect(inner).toContain("AND (event_date >= DATE '2026-10-09')");
  });
  it("pushes the frozen onboarding date window into every raw source before deduplication", () => {
    const query = `SELECT COUNT(*) AS n FROM (
      SELECT * FROM analytics_events WHERE org_id = 'org' AND event_date <= DATE '2026-10-08'
      UNION ALL
      SELECT * FROM analytics_events WHERE org_id IS NULL AND owner_email = 'owner@example.test' AND event_date <= DATE '2026-10-08'
    ) AS analytics_events WHERE event_date >= DATE '2026-10-08' AND event_date <= DATE '2026-10-08'`;

    const rendered = renderFirstPartyAnalyticsBigQuerySql(query, [], table, {
      eventDateRange: { startDate: "2026-10-08", endDate: "2026-10-08" },
    });
    const sources = [
      ...rendered.matchAll(
        /SELECT \* FROM `example-project\.analytics\.events` WHERE([\s\S]*?) QUALIFY ROW_NUMBER\(\)/g,
      ),
    ];

    expect(sources).toHaveLength(2);
    for (const source of sources) {
      expect(source[1]).toContain("event_date >= DATE '2026-10-08'");
      expect(source[1]).toContain("event_date <= DATE '2026-10-08'");
    }
    expect(rendered.match(/QUALIFY ROW_NUMBER\(\)/g)).toHaveLength(2);
  });
  it("deduplicates a combined org and owner scan within the original scope groups", () => {
    const query = `SELECT id, org_id FROM (
      SELECT * FROM analytics_events
      WHERE (org_id = 'org' OR (org_id IS NULL AND owner_email = 'owner@example.test'))
        AND event_date <= DATE '2026-10-09'
    ) AS analytics_events WHERE event_name = 'signup'`;

    const rendered = renderFirstPartyAnalyticsBigQuerySql(query, [], table, {
      eventDateRange: { startDate: "2026-09-24", endDate: "2026-10-08" },
      scopedEventsSingleScan: true,
    });
    const dedup = rendered.indexOf(" QUALIFY ROW_NUMBER()");
    const rawSource = rendered.slice(0, dedup);

    expect(
      rendered.match(/FROM `example-project\.analytics\.events`/g),
    ).toHaveLength(1);
    expect(rawSource).toContain(
      "(org_id = 'org' OR (org_id IS NULL AND owner_email = 'owner@example.test'))",
    );
    expect(rawSource).toContain("event_date >= DATE '2026-09-24'");
    expect(rawSource).toContain("event_date <= DATE '2026-10-08'");
    expect(rendered).toContain(
      "QUALIFY ROW_NUMBER() OVER (PARTITION BY id, org_id ORDER BY received_at DESC) = 1",
    );
  });
  it("forwards single-scan scope deduplication through the bounded request wrapper", () => {
    const query = `SELECT id FROM (
      SELECT * FROM analytics_events
      WHERE (org_id = 'org' OR (org_id IS NULL AND owner_email = 'owner@example.test'))
    ) AS analytics_events`;
    const defaultRequest = renderFirstPartyAnalyticsBigQueryRequestSql(
      query,
      [],
      table,
    );
    const scopedRequest = renderFirstPartyAnalyticsBigQueryRequestSql(
      query,
      [],
      table,
      { scopedEventsSingleScan: true },
    );

    expect(defaultRequest).toContain(
      "QUALIFY ROW_NUMBER() OVER (PARTITION BY id ORDER BY received_at DESC) = 1",
    );
    expect(scopedRequest).toContain(
      "QUALIFY ROW_NUMBER() OVER (PARTITION BY id, org_id ORDER BY received_at DESC) = 1",
    );
    expect(
      scopedRequest.match(/FROM `example-project\.analytics\.events`/g),
    ).toHaveLength(1);
    expect(scopedRequest).toContain("LIMIT 5000");
  });
  it("rejects impossible calendar dates before sending the query", () => {
    expect(() =>
      renderFirstPartyAnalyticsBigQuerySql(
        `SELECT id FROM ${source} WHERE event_name = 'signup'`,
        [],
        table,
        { eventDateRange: { startDate: "2026-02-31", endDate: "2026-03-01" } },
      ),
    ).toThrow("First-party event date bounds must be calendar dates");
    expect(runQuery).not.toHaveBeenCalled();
  });
});

describe("first-party BigQuery backend", () => {
  it("caches the org sink setting briefly instead of reading settings per event", async () => {
    const scope = { userEmail: "owner@example.com", orgId: "org_builder" };

    await expect(getFirstPartyAnalyticsBackend(scope)).resolves.toMatchObject({
      sink: "dual",
      table: "builder-3b0a2.analytics.first_party_analytics_events_raw",
    });
    await getFirstPartyAnalyticsBackend(scope);

    expect(getScopedSettingRecord).toHaveBeenCalledTimes(1);
  });

  it("uses only the org sink setting for org-scoped previews", async () => {
    getOrgSetting.mockResolvedValue(null);

    await expect(
      getFirstPartyAnalyticsBackend({
        userEmail: "admin@example.com",
        orgId: "customer-org",
        credentialScope: "org",
      }),
    ).resolves.toEqual({
      sink: "postgres",
      sinkSetting: "absent",
      table: null,
      backfillCursor: null,
      backfillCompleted: false,
      modelTable: null,
    });

    expect(getOrgSetting).toHaveBeenCalledWith(
      "customer-org",
      FIRST_PARTY_ANALYTICS_BACKEND_SETTING,
    );
    expect(getScopedSettingRecord).not.toHaveBeenCalled();
  });

  it("does not reuse a personal fallback backend cached for the same org", async () => {
    getScopedSettingRecord.mockResolvedValue({
      sink: "bigquery",
      table: "personal-project.analytics.personal_events",
    });
    getOrgSetting.mockResolvedValue(null);

    await expect(
      getFirstPartyAnalyticsBackend({
        userEmail: "admin@example.com",
        orgId: "customer-org",
      }),
    ).resolves.toMatchObject({ sink: "bigquery" });
    await expect(
      getFirstPartyAnalyticsBackend({
        userEmail: "admin@example.com",
        orgId: "customer-org",
        credentialScope: "org",
      }),
    ).resolves.toMatchObject({ sink: "postgres", table: null });

    expect(getOrgSetting).toHaveBeenCalledTimes(1);
  });

  it("qualifies logical sources and quotes scope values for BigQuery", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT * FROM (SELECT * FROM analytics_events WHERE owner_email = ? AND event_date <= ?) AS analytics_events",
      ["owner'o@example.com", "2026-08-05"],
      {
        projectId: "builder-3b0a2",
        datasetId: "analytics",
        tableId: "first_party_analytics_events_raw",
        fullyQualified:
          "builder-3b0a2.analytics.first_party_analytics_events_raw",
      },
    );

    expect(sql).toContain(
      "FROM `builder-3b0a2.analytics.first_party_analytics_events_raw`",
    );
    expect(sql).toContain(
      "QUALIFY ROW_NUMBER() OVER (PARTITION BY id ORDER BY received_at DESC) = 1",
    );
    expect(sql).toContain("'owner\\'o@example.com'");
    expect(sql).toContain("'2026-08-05'");
  });

  it("does not bind markers inside SQL string literals", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT '$1' AS marker FROM analytics_events WHERE owner_email = $1",
      ["owner@example.com"],
      {
        projectId: "builder-3b0a2",
        datasetId: "analytics",
        tableId: "first_party_analytics_events_raw",
        fullyQualified:
          "builder-3b0a2.analytics.first_party_analytics_events_raw",
      },
    );

    expect(sql).toContain("SELECT '$1' AS marker");
    expect(sql).toContain("owner_email = 'owner@example.com'");
  });

  it("keeps regular PostgreSQL backslashes from hiding later binds", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT 'ends with \\' AS marker FROM analytics_events WHERE owner_email = $1",
      ["owner@example.com"],
      {
        projectId: "builder-3b0a2",
        datasetId: "analytics",
        tableId: "first_party_analytics_events_raw",
        fullyQualified:
          "builder-3b0a2.analytics.first_party_analytics_events_raw",
      },
    );

    expect(sql).toContain("owner_email = 'owner@example.com'");
    expect(sql).toContain("SELECT 'ends with \\\\' AS marker");
  });

  it.each([
    "-- ignored $2 ?\r",
    "/* outer /* inner $2 ? */ still ignored $2 ? */",
  ])("binds only executable markers after %s", (comment) => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      `SELECT '$2 ?' AS marker ${comment} FROM analytics_events WHERE owner_email = $1`,
      ["synthetic@example.test"],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      },
    );

    expect(sql).toContain("SELECT '$2 ?' AS marker");
    expect(sql).toContain("owner_email = 'synthetic@example.test'");
    expect(
      readAgentSqlQuery(sql, { dialect: "bigquery" }).sources,
    ).toMatchObject([
      {
        name: "synthetic_events",
        qualifiers: ["example-project", "analytics"],
      },
    ]);
    expect(
      lexAgentSql(sql, { dialect: "bigquery" }).some(
        (token) => token.kind === "parameter",
      ),
    ).toBe(false);
  });

  it("preserves literal FROM text while qualifying CTE inputs", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "WITH analytics_events AS (SELECT * FROM analytics_event_daily_rollups) SELECT 'FROM analytics_events' AS marker FROM analytics_events",
      [],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      },
    );

    expect(sql).toContain(
      "SELECT 'FROM analytics_events' AS marker FROM analytics_events",
    );
    expect(
      readAgentSqlQuery(sql, { dialect: "bigquery" }).sources,
    ).toMatchObject([
      {
        name: "synthetic_events_daily_rollups",
        qualifiers: ["example-project", "analytics"],
        cte: false,
      },
      { name: "analytics_events", cte: true },
    ]);
  });

  it("preserves PostgreSQL quote, backslash and multiline string content", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT 'can''t \\n\nFROM analytics_events' AS marker FROM analytics_events",
      [],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      },
    );

    expect(sql).toContain(
      "SELECT 'can\\'t \\\\n\\nFROM analytics_events' AS marker",
    );
    expect(
      readAgentSqlQuery(sql, { dialect: "bigquery" }).sources,
    ).toHaveLength(1);
  });

  it("keeps translation syntax inside literal data unchanged", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT 'now()::date INTERVAL ''3 days'' event_date <= ''2026-08-05'' coalesce(a, b) ::jsonb ->> ''key''' AS marker FROM analytics_events",
      [],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      },
    );

    expect(sql).toContain(
      String.raw`SELECT 'now()::date INTERVAL \'3 days\' event_date <= \'2026-08-05\' coalesce(a, b) ::jsonb ->> \'key\'' AS marker`,
    );
    expect(
      readAgentSqlQuery(sql, { dialect: "bigquery" }).sources,
    ).toHaveLength(1);
  });

  it("translates every JSON read around literal look-alikes and nested reads", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT properties::jsonb ->> 'a' AS a, 'properties::jsonb ->> ''b''' AS marker, (properties::jsonb ->> 'c')::jsonb ->> 'd' AS d, coalesce(nullif(path, ')'), '(', path) AS p, properties::jsonb ->> 'e' AS e FROM analytics_events",
      [],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      },
    );

    expect(sql).toContain(`JSON_VALUE(properties, '$."a"') AS a`);
    expect(sql).toContain(String.raw`'properties::jsonb ->> \'b\'' AS marker`);
    expect(sql).toContain(
      `JSON_VALUE((JSON_VALUE(properties, '$."c"')), '$."d"') AS d`,
    );
    expect(sql).toContain(`COALESCE(nullif(path, ')'), '(', path) AS p`);
    expect(sql).toContain(`JSON_VALUE(properties, '$."e"') AS e`);
  });

  it("translates quoted identifiers without binding their marker text", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      'SELECT "$1?" AS marker FROM "analytics_events" WHERE owner_email = $1',
      ["synthetic@example.test"],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      },
    );

    expect(sql).toContain(
      "SELECT `$1?` AS marker FROM `example-project.analytics.synthetic_events`",
    );
    expect(sql).toContain("owner_email = 'synthetic@example.test'");
  });

  it.each(['"has`backtick"', '"has\\backslash"'])(
    "refuses an identifier that cannot be represented by the BigQuery reader: %s",
    (identifier) => {
      expect(() =>
        renderFirstPartyAnalyticsBigQuerySql(
          `SELECT ${identifier} FROM analytics_events`,
          [],
          {
            projectId: "example-project",
            datasetId: "analytics",
            tableId: "synthetic_events",
            fullyQualified: "example-project.analytics.synthetic_events",
          },
        ),
      ).toThrow(FirstPartyAnalyticsUnsupportedSqlError);
    },
  );

  it.each([
    'WITH "analytics.analytics_events" AS (SELECT * FROM analytics_event_daily_rollups) SELECT * FROM "analytics.analytics_events"',
    'WITH "Analytics_Events" AS (SELECT * FROM analytics_event_daily_rollups) SELECT * FROM analytics_events',
    'WITH "A" AS (SELECT * FROM analytics_events), wrapper AS (WITH "a" AS (SELECT * FROM analytics_event_daily_rollups) SELECT * FROM "A") SELECT * FROM wrapper',
  ])("refuses changed source bindings across dialects: %s", (query) => {
    expect(() =>
      renderFirstPartyAnalyticsBigQuerySql(query, [], {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      }),
    ).toThrow(FirstPartyAnalyticsUnsupportedSqlError);
  });

  it("refuses PostgreSQL word/string adjacency that GoogleSQL reads as a raw literal", () => {
    expect(() =>
      renderFirstPartyAnalyticsBigQuerySql(
        "SELECT r'path\\suffix' AS marker FROM analytics_events",
        [],
        {
          projectId: "example-project",
          datasetId: "analytics",
          tableId: "synthetic_events",
          fullyQualified: "example-project.analytics.synthetic_events",
        },
      ),
    ).toThrow(FirstPartyAnalyticsUnsupportedSqlError);
  });

  it.each([
    [
      "SELECT DATE '2026-08-05' AS marker FROM ANALYTICS_EVENTS",
      "DATE '2026-08-05'",
    ],
    [
      "SELECT INTERVAL '3 days' AS marker FROM analytics_events",
      "INTERVAL 3 DAY",
    ],
  ])(
    "keeps separated typed literals and unquoted source folding: %s",
    (query, literal) => {
      const sql = renderFirstPartyAnalyticsBigQuerySql(query, [], {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      });

      expect(sql).toContain(literal);
      expect(sql).toContain(
        "FROM `example-project.analytics.synthetic_events`",
      );
    },
  );

  it("keeps an interval literal whole when it continues past an escaped quote", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT * FROM analytics_events WHERE timestamp > now() - INTERVAL '7 days'' AND event_name = ''x'",
      [],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      },
    );

    expect(sql).toContain("INTERVAL '7 days\\' AND event_name = \\'x'");
    expect(sql).not.toContain("INTERVAL 7 DAY");
  });

  it.each([
    "E'escaped\\n'",
    "B'0101'",
    "X'ab'",
    "N'national'",
    "$$FROM analytics_events $1$$",
  ])(
    "refuses unsupported PostgreSQL literal %s before running BigQuery",
    (literal) => {
      expect(() =>
        renderFirstPartyAnalyticsBigQuerySql(
          `SELECT ${literal} AS marker FROM analytics_events WHERE owner_email = $1`,
          ["synthetic@example.test"],
          {
            projectId: "example-project",
            datasetId: "analytics",
            tableId: "synthetic_events",
            fullyQualified: "example-project.analytics.synthetic_events",
          },
        ),
      ).toThrow(FirstPartyAnalyticsUnsupportedSqlError);
      expect(runQuery).not.toHaveBeenCalled();
    },
  );

  it("keeps special scope values inside GoogleSQL literals through deduplication", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT * FROM (SELECT * FROM analytics_events WHERE owner_email = $1 AND org_id = $2 AND event_date <= $3) AS analytics_events",
      [
        "synthetic'\\) UNION ALL@example.test",
        "synthetic'\\org\nline",
        "2026-08-05",
      ],
      {
        projectId: "example-project",
        datasetId: "analytics",
        tableId: "synthetic_events",
        fullyQualified: "example-project.analytics.synthetic_events",
      },
    );

    expect(sql).toContain(
      "owner_email = 'synthetic\\'\\\\) UNION ALL@example.test'",
    );
    expect(sql).toContain("org_id = 'synthetic\\'\\\\org\\nline'");
    expect(sql).toContain(
      "event_date <= DATE '2026-08-05' QUALIFY ROW_NUMBER()",
    );
    expect(
      readAgentSqlQuery(sql, { dialect: "bigquery" }).sources,
    ).toHaveLength(1);
    const tokens = lexAgentSql(sql, { dialect: "bigquery" });
    expect(
      tokens.filter(
        (token) => token.kind === "word" && token.value === "union",
      ),
    ).toHaveLength(0);
    expect(
      tokens.filter(
        (token) => token.kind === "word" && token.value === "qualify",
      ),
    ).toHaveLength(1);
  });

  it("keeps union branches separated after source deduplication", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT * FROM analytics_events WHERE event_name = 'signup' UNION ALL SELECT * FROM analytics_events WHERE event_name = 'login'",
      [],
      {
        projectId: "builder-3b0a2",
        datasetId: "analytics",
        tableId: "first_party_analytics_events_raw",
        fullyQualified:
          "builder-3b0a2.analytics.first_party_analytics_events_raw",
      },
    );

    expect(sql).toContain(
      "QUALIFY ROW_NUMBER() OVER (PARTITION BY id ORDER BY received_at DESC) = 1 UNION ALL",
    );
    expect(sql).not.toContain("= 1UNION ALL");
  });

  it("translates the PostgreSQL date expressions used by dashboard SQL", () => {
    const sql = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT to_char(CURRENT_DATE - INTERVAL '30 days', 'YYYY-MM-DD') AS start_date FROM analytics_events",
      [],
      {
        projectId: "builder-3b0a2",
        datasetId: "analytics",
        tableId: "first_party_analytics_events_raw",
        fullyQualified:
          "builder-3b0a2.analytics.first_party_analytics_events_raw",
      },
    );

    expect(sql).toContain(
      "FORMAT_DATE('%Y-%m-%d', CAST(DATE_SUB(CURRENT_DATE(), INTERVAL 30 DAY) AS DATE))",
    );
    expect(sql).not.toMatch(/to_char|INTERVAL '30 days'/i);
  });

  it("keeps event_date comparisons typed as BigQuery dates", () => {
    const table = {
      projectId: "builder-3b0a2",
      datasetId: "analytics",
      tableId: "first_party_analytics_events_raw",
      fullyQualified:
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
    };
    const scopedDate = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT * FROM (SELECT * FROM analytics_events WHERE event_date <= ?) AS analytics_events WHERE event_date >= to_char(CURRENT_DATE - INTERVAL '7 days', 'YYYY-MM-DD')",
      ["2026-08-14"],
      table,
    );

    expect(scopedDate).toContain("event_date <= DATE '2026-08-14'");
    expect(scopedDate).toContain(
      "event_date >= CAST(DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY) AS DATE)",
    );
    expect(scopedDate).not.toContain("event_date <= '2026-08-14'");
  });

  it("keeps derived cohort_date comparisons typed as BigQuery dates", () => {
    const table = {
      projectId: "builder-3b0a2",
      datasetId: "analytics",
      tableId: "first_party_analytics_events_raw",
      fullyQualified:
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
    };
    const scopedDate = renderFirstPartyAnalyticsBigQuerySql(
      "WITH base AS (SELECT event_date AS cohort_date FROM analytics_events) SELECT * FROM base WHERE base.cohort_date >= to_char(CURRENT_DATE - INTERVAL '7 days', 'YYYY-MM-DD') AND base.cohort_date <= ?",
      ["2026-08-14"],
      table,
    );

    expect(scopedDate).toContain(
      "base.cohort_date >= CAST(DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY) AS DATE)",
    );
    expect(scopedDate).toContain("base.cohort_date <= DATE '2026-08-14'");
    expect(scopedDate).not.toContain("cohort_date >= FORMAT_DATE");
  });

  it("removes redundant COALESCE arguments from dashboard SQL", () => {
    const table = {
      projectId: "builder-3b0a2",
      datasetId: "analytics",
      tableId: "first_party_analytics_events_raw",
      fullyQualified:
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
    };
    const rendered = renderFirstPartyAnalyticsBigQuerySql(
      "SELECT COALESCE(template, template, app) AS value FROM analytics_events",
      [],
      table,
    );

    expect(rendered).toContain("COALESCE(template, app)");
    expect(rendered).not.toContain("COALESCE(template, template, app)");
  });

  it.each([
    [
      "SELECT sum(amount)::numeric AS v FROM analytics_events",
      "CAST(sum(amount) AS NUMERIC)",
    ],
    [
      "SELECT count(*)::int AS v FROM analytics_events",
      "CAST(count(*) AS INT64)",
    ],
    [
      "SELECT (COALESCE(properties, '{}'))::text AS v FROM analytics_events",
      "CAST((COALESCE(properties, '{}')) AS STRING)",
    ],
    [
      "SELECT '2026-08-01'::date AS v FROM analytics_events",
      "CAST('2026-08-01' AS DATE)",
    ],
    ["SELECT DATE'2026-08-01' AS v FROM analytics_events", "DATE '2026-08-01'"],
    [
      "SELECT properties::jsonb ->> '$ai_model' AS v FROM analytics_events",
      `JSON_VALUE(properties, '$."$ai_model"')`,
    ],
    [
      "SELECT properties::jsonb ->> 'page.title' AS v FROM analytics_events",
      `JSON_VALUE(properties, '$."page.title"')`,
    ],
    [
      "SELECT properties::jsonb ->> 'owner''s\\key' AS v FROM analytics_events",
      String.raw`JSON_VALUE(properties, '$."owner\'s\\\\key"')`,
    ],
    [
      "SELECT COALESCE(properties,'{}')::jsonb ->> 'k' AS v FROM analytics_events",
      `JSON_VALUE(COALESCE(properties, '{}'), '$."k"')`,
    ],
    [
      "SELECT date_trunc('month', event_date) AS v FROM analytics_events",
      "DATE_TRUNC(CAST(event_date AS DATE), MONTH)",
    ],
    [
      "SELECT date_trunc('day', event_date) AS v FROM analytics_events",
      "DATE_TRUNC(CAST(event_date AS DATE), DAY)",
    ],
    [
      "SELECT date_trunc('day', timestamp::timestamptz) AS v FROM analytics_events",
      "DATE_TRUNC(CAST(CAST(timestamp AS TIMESTAMP) AS DATE), DAY)",
    ],
    [
      "SELECT date_trunc('week', event_date) AS v FROM analytics_events",
      "DATE_TRUNC(CAST(event_date AS DATE), WEEK(MONDAY))",
    ],
  ])("translates %s for BigQuery", (sql, expected) => {
    const rendered = renderFirstPartyAnalyticsBigQuerySql(sql, [], {
      projectId: "builder-3b0a2",
      datasetId: "analytics",
      tableId: "first_party_analytics_events_raw",
      fullyQualified:
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
    });

    expect(rendered).toContain(expected);
  });

  it.each([
    [
      "SELECT date_trunc('hour', timestamp::timestamptz) AS d FROM analytics_events",
      "date_trunc('hour', ...)",
    ],
    [
      "SELECT DISTINCT ON (user_id) user_id FROM analytics_events",
      "SELECT DISTINCT ON",
    ],
    [
      "SELECT properties ->> 'plan' AS d FROM analytics_events",
      "PostgreSQL JSON operators",
    ],
    [
      "SELECT to_char(event_date, 'YYYY-MM') AS d FROM analytics_events",
      "to_char(..., 'YYYY-MM')",
    ],
    [
      "SELECT properties::json AS p FROM analytics_events",
      "a PostgreSQL json cast",
    ],
    [
      "SELECT id FROM analytics_events WHERE path ILIKE '%signup%'",
      "ILIKE/SIMILAR TO",
    ],
    [
      "SELECT column'value' AS d FROM analytics_events",
      "a string literal without a preceding separator",
    ],
  ])("names the unsupported construct for %s", (sql, construct) => {
    const table = {
      projectId: "builder-3b0a2",
      datasetId: "analytics",
      tableId: "first_party_analytics_events_raw",
      fullyQualified:
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
    };

    let thrown: unknown;
    try {
      renderFirstPartyAnalyticsBigQuerySql(sql, [], table);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(FirstPartyAnalyticsUnsupportedSqlError);
    expect((thrown as FirstPartyAnalyticsUnsupportedSqlError).construct).toBe(
      construct,
    );
  });

  it("uses the Builder production project and isolated raw table by default", async () => {
    await expect(getFirstPartyAnalyticsTable()).resolves.toEqual({
      projectId: "builder-3b0a2",
      datasetId: "analytics",
      tableId: "first_party_analytics_events_raw",
      fullyQualified:
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
    });
  });

  it("forwards the query abort signal through project resolution", async () => {
    const signal = new AbortController().signal;

    await getFirstPartyAnalyticsTable(undefined, signal);

    expect(getBigQueryProjectId).toHaveBeenCalledWith(signal);
  });

  it("compares BigQuery retention metrics against the copied non-http scope", async () => {
    runQuery.mockResolvedValue({
      rows: [
        {
          event_count: "12",
          daily_rollup_rows: "3",
          first_event_date: "2026-07-01",
          last_event_date: "2026-08-01",
        },
      ],
    });

    await expect(
      getFirstPartyAnalyticsBigQueryMetrics(
        { userEmail: "owner@example.com", orgId: "org_builder" },
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
        { includeLegacyOwnerRows: false, startDate: "2026-07-01" },
      ),
    ).resolves.toMatchObject({ eventCount: 12, dailyRollupRows: 3 });

    expect(runQuery).toHaveBeenCalledWith(
      expect.stringContaining("event_name IS DISTINCT FROM 'http.response'"),
      { maxBytesBilled: undefined },
    );
  });

  it.each([
    {
      name: "combined org and legacy owner",
      orgId: "org_example",
      includeLegacyOwnerRows: true,
      tenantFilter:
        "(org_id = 'org_example' OR (org_id IS NULL AND owner_email = 'owner@example.com'))",
    },
    {
      name: "org only",
      orgId: "org_example",
      includeLegacyOwnerRows: false,
      tenantFilter: "(org_id = 'org_example')",
    },
    {
      name: "owner only",
      orgId: null,
      includeLegacyOwnerRows: true,
      tenantFilter: "(org_id IS NULL AND owner_email = 'owner@example.com')",
    },
  ])(
    "bounds health metrics and preserves scoped receipt identity for $name",
    async ({ orgId, includeLegacyOwnerRows, tenantFilter }) => {
      runQuery.mockResolvedValue({
        rows: [
          {
            event_count: 0,
            daily_rollup_rows: 0,
            first_event_date: null,
            last_event_date: null,
          },
        ],
      });

      await expect(
        getFirstPartyAnalyticsBigQueryMetrics(
          { userEmail: "owner@example.com", orgId },
          "example-project.analytics.events",
          {
            includeLegacyOwnerRows,
            startDate: "2026-09-17",
            endDate: "2026-10-16",
            maxBytesBilled: 100_000_000,
          },
        ),
      ).resolves.toEqual({
        eventCount: 0,
        dailyRollupRows: 0,
        firstEventDate: null,
        lastEventDate: null,
      });

      const [sql, options] = runQuery.mock.calls[0]!;
      expect(options).toEqual({ maxBytesBilled: 100_000_000 });
      expect(sql).toContain("FROM `example-project.analytics.events`");
      expect(sql).not.toContain("events_query");
      const beforeDeduplication = sql.slice(0, sql.indexOf("QUALIFY"));
      expect(beforeDeduplication).toContain("event_date >= DATE '2026-09-17'");
      expect(beforeDeduplication).toContain("event_date <= DATE '2026-10-16'");
      expect(beforeDeduplication).toContain(
        "event_name IS DISTINCT FROM 'http.response'",
      );
      expect(beforeDeduplication).toContain(`WHERE ${tenantFilter}`);
      expect(sql).toContain(
        "ROW_NUMBER() OVER (PARTITION BY id, org_id ORDER BY received_at DESC) = 1",
      );
      expect(sql).not.toContain("CURRENT_DATE");
      expect(sql).not.toContain("SELECT *");
    },
  );

  it("propagates a rejected capped metrics read instead of returning empty metrics", async () => {
    const failure = new Error(
      "BigQuery query exceeded its configured billed-byte limit",
    );
    runQuery.mockRejectedValueOnce(failure);

    await expect(
      getFirstPartyAnalyticsBigQueryMetrics(
        { userEmail: "owner@example.com", orgId: null },
        "example-project.analytics.events",
        {
          startDate: "2026-09-17",
          endDate: "2026-10-16",
          maxBytesBilled: 100_000_000,
        },
      ),
    ).rejects.toBe(failure);
    expect(runQuery.mock.calls[0]![0]).toContain(
      "(org_id IS NULL AND owner_email = 'owner@example.com')",
    );
  });

  it("uses separate indexed tenant branches for the backfill cursor", async () => {
    execute.mockResolvedValue({ rows: [] });

    await expect(
      backfillFirstPartyAnalyticsBatch(
        { userEmail: "owner@example.com", orgId: "org_builder" },
        null,
        25,
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
        { now: () => "2026-08-08T00:00:00.000Z" },
      ),
    ).resolves.toMatchObject({ nextCursor: null, copied: 0, complete: true });

    expect(execute).toHaveBeenCalledTimes(2);
    const [orgQuery] = execute.mock.calls[0] ?? [];
    const [personalQuery] = execute.mock.calls[1] ?? [];
    for (const query of [orgQuery, personalQuery]) {
      expect(query.sql).toContain("SELECT id, received_at");
      expect(query.sql).toContain(
        "event_name IS DISTINCT FROM 'http.response'",
      );
      expect(query.sql).toContain("ORDER BY received_at ASC, id ASC LIMIT $3");
      expect(query.sql).not.toContain("SELECT *");
      expect(query.sql).not.toContain("UNION ALL");
    }
    expect(orgQuery.args).toEqual([
      "org_builder",
      "2026-06-09T00:00:00.000Z",
      25,
    ]);
    expect(personalQuery.args).toEqual([
      "owner@example.com",
      "2026-06-09T00:00:00.000Z",
      25,
    ]);
  });

  it("applies the tuple cursor after the initial backfill batch", async () => {
    execute.mockResolvedValue({ rows: [] });

    await expect(
      backfillFirstPartyAnalyticsBatch(
        { userEmail: "owner@example.com", orgId: "org_builder" },
        JSON.stringify({
          receivedAt: "2026-07-25T11:01:33.023Z",
          id: "evt_last",
        }),
        25,
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
        { now: () => "2026-08-08T00:00:00.000Z" },
      ),
    ).resolves.toMatchObject({ copied: 0, complete: true });

    expect(execute).toHaveBeenCalledTimes(2);
    const [orgQuery] = execute.mock.calls[0] ?? [];
    const [personalQuery] = execute.mock.calls[1] ?? [];
    expect(orgQuery.sql).toContain("(received_at, id) > ($3, $4)");
    expect(personalQuery.sql).toContain("(received_at, id) > ($3, $4)");
    expect(orgQuery.args).toEqual([
      "org_builder",
      "2026-06-09T00:00:00.000Z",
      "2026-07-25T11:01:33.023Z",
      "evt_last",
      25,
    ]);
    expect(personalQuery.args).toEqual([
      "owner@example.com",
      "2026-06-09T00:00:00.000Z",
      "2026-07-25T11:01:33.023Z",
      "evt_last",
      25,
    ]);
  });

  it("keeps shard bounds disjoint while continuing from a shard cursor", async () => {
    execute.mockResolvedValue({ rows: [] });

    await expect(
      backfillFirstPartyAnalyticsBatch(
        { userEmail: "owner@example.com", orgId: "org_builder" },
        JSON.stringify({
          receivedAt: "2026-07-25T11:01:33.023Z",
          id: "evt_last",
        }),
        25,
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
        {
          now: () => "2026-08-08T00:00:00.000Z",
          rangeStart: {
            receivedAt: "2026-07-25T00:00:00.000Z",
            id: "",
          },
          rangeEnd: {
            receivedAt: "2026-07-26T00:00:00.000Z",
            id: "",
          },
          rangeEndInclusive: false,
        },
      ),
    ).resolves.toMatchObject({ copied: 0, complete: true });

    const [orgQuery] = execute.mock.calls[0] ?? [];
    expect(orgQuery.sql).toContain("(received_at, id) < ($3, $4)");
    expect(orgQuery.sql).toContain("(received_at, id) > ($5, $6)");
    expect(orgQuery.args).toEqual([
      "org_builder",
      "2026-06-09T00:00:00.000Z",
      "2026-07-26T00:00:00.000Z",
      "",
      "2026-07-25T11:01:33.023Z",
      "evt_last",
      25,
    ]);
  });

  it("keeps an oversized backfill request bounded", async () => {
    execute.mockResolvedValue({ rows: [] });

    await backfillFirstPartyAnalyticsBatch(
      { userEmail: "owner@example.com", orgId: "org_builder" },
      null,
      10_000,
      "builder-3b0a2.analytics.first_party_analytics_events_raw",
    );

    const [orgQuery] = execute.mock.calls[0] ?? [];
    const [personalQuery] = execute.mock.calls[1] ?? [];
    expect(orgQuery.args.at(-1)).toBe(750);
    expect(personalQuery.args.at(-1)).toBe(750);
  });

  it("keeps BigQuery streaming requests bounded", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      insertFirstPartyAnalyticsRows(
        Array.from({ length: 201 }, (_, index) => ({ id: `event-${index}` })),
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
      ),
    ).resolves.toBe(201);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getBigQueryAccessToken).toHaveBeenCalledWith({
      preferServiceAccount: true,
    });
    expect(
      JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string),
    ).toMatchObject({ skipInvalidRows: true, ignoreUnknownValues: false });
    expect(
      JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string).rows,
    ).toHaveLength(200);
    expect(
      JSON.parse(fetchMock.mock.calls[1]?.[1]?.body as string).rows,
    ).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it("delivers only rows BigQuery did not reject", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        insertErrors: [{ index: 1, errors: [{ message: "invalid event" }] }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      insertFirstPartyAnalyticsRowsWithResults(
        [{ id: "event-1" }, { id: "event-2" }],
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
      ),
    ).resolves.toEqual({
      acceptedIds: ["event-1"],
      rejectedIds: ["event-2"],
      error: "BigQuery rejected 1 event row(s): invalid event",
    });
    vi.unstubAllGlobals();
  });

  it("reconciles rows after an ambiguous insert response", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("socket closed"));
    vi.stubGlobal("fetch", fetchMock);
    runQuery.mockResolvedValue({
      rows: [{ id: "event-1" }],
      schema: [{ name: "id", type: "STRING" }],
    });

    await expect(
      insertFirstPartyAnalyticsRowsWithResults(
        [{ id: "event-1" }, { id: "event-2" }],
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
      ),
    ).resolves.toEqual({
      acceptedIds: ["event-1"],
      rejectedIds: ["event-2"],
      error: "socket closed",
    });
    expect(runQuery).toHaveBeenCalledWith(
      expect.stringContaining("SELECT id FROM"),
    );
    vi.unstubAllGlobals();
  });

  it("reuses the table resolver and bounds dedicated BigQuery concurrency", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const fetchMock = vi.fn().mockImplementation(async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return { ok: true, json: async () => ({}) };
    });
    vi.stubGlobal("fetch", fetchMock);

    const insertRows = await createFirstPartyAnalyticsInserter(
      "builder-3b0a2.analytics.first_party_analytics_events_raw",
      { maxRowsPerRequest: 500, maxConcurrentRequests: 2 },
    );
    await expect(
      insertRows(
        Array.from({ length: 1_001 }, (_, index) => ({
          id: `event-${index}`,
        })),
      ),
    ).resolves.toBe(1_001);

    expect(getBigQueryProjectId).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(maxInFlight).toBe(2);
    vi.unstubAllGlobals();
  });

  it("hydrates only the bounded indexed keys selected for a batch", async () => {
    execute
      .mockResolvedValueOnce({
        rows: [
          {
            id: "org-event",
            received_at: "2026-07-25T11:01:33.023Z",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "org-event",
            public_key_id: "pk",
            event_name: "page_view",
            timestamp: "2026-07-25T11:01:33.023Z",
            event_date: "2026-07-25",
            received_at: "2026-07-25T11:01:33.023Z",
            properties: "{}",
            context: "{}",
            owner_email: "owner@example.com",
            org_id: "org_builder",
          },
        ],
      });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      backfillFirstPartyAnalyticsBatch(
        { userEmail: "owner@example.com", orgId: "org_builder" },
        null,
        25,
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
      ),
    ).resolves.toMatchObject({ copied: 1, complete: true });

    expect(execute).toHaveBeenCalledTimes(3);
    const [hydrateQuery] = execute.mock.calls[2] ?? [];
    expect(hydrateQuery.sql).toContain("SELECT id, public_key_id, event_name");
    expect(hydrateQuery.sql).toContain("WHERE id IN ($1)");
    expect(hydrateQuery.args).toEqual(["org-event"]);
    vi.unstubAllGlobals();
  });

  it("chunks hydration keys without changing selected event order", async () => {
    const indexedRows = Array.from({ length: 901 }, (_, index) => ({
      id: `event-${index}`,
      received_at: new Date(Date.UTC(2026, 6, 25, 0, 0, index)).toISOString(),
    }));
    const hydratedRows = indexedRows.map((row) => ({
      ...row,
      public_key_id: "pk",
      event_name: "page_view",
      timestamp: row.received_at,
      event_date: "2026-07-25",
      properties: "{}",
      context: "{}",
      owner_email: "owner@example.com",
      org_id: "org_builder",
    }));
    execute.mockImplementation(
      async (query: { sql: string; args: string[] }) => {
        if (query.sql.includes("SELECT id, received_at")) {
          return {
            rows: query.sql.includes("org_id = $1") ? indexedRows : [],
          };
        }
        return {
          rows: hydratedRows.filter((row) => query.args.includes(row.id)),
        };
      },
    );
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      backfillFirstPartyAnalyticsBatch(
        { userEmail: "owner@example.com", orgId: "org_builder" },
        null,
        901,
        "builder-3b0a2.analytics.first_party_analytics_events_raw",
      ),
    ).resolves.toMatchObject({ copied: 750 });

    expect(execute).toHaveBeenCalledTimes(3);
    const [firstHydration] = execute.mock.calls.slice(2);
    expect(firstHydration?.[0].args).toHaveLength(750);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    vi.unstubAllGlobals();
  });

  it("persists the cutover setting with its table and completion marker", async () => {
    await saveFirstPartyAnalyticsBackend(
      { userEmail: "owner@example.com", orgId: "org_builder" },
      {
        sink: "bigquery",
        table: "builder-3b0a2.analytics.first_party_analytics_events_raw",
        backfillCursor: "evt_last",
        backfillCompleted: true,
      },
    );

    expect(putScopedSettingRecord).toHaveBeenCalledWith(
      { email: "owner@example.com", orgId: "org_builder" },
      "first-party-analytics-backend",
      expect.objectContaining({
        sink: "bigquery",
        table: "builder-3b0a2.analytics.first_party_analytics_events_raw",
        backfillCursor: "evt_last",
        backfillCompleted: true,
      }),
    );
  });

  it("keeps the stored events model when a save does not name one", async () => {
    const scope = { userEmail: "owner@example.com", orgId: "org_builder" };
    getScopedSettingRecord.mockResolvedValue({
      sink: "bigquery",
      table: "builder-3b0a2.analytics.first_party_analytics_events_raw",
      model: { table: "builder-3b0a2.dbt_mart.fact_events" },
    });

    await expect(getFirstPartyAnalyticsBackend(scope)).resolves.toMatchObject({
      modelTable: "builder-3b0a2.dbt_mart.fact_events",
    });
    await saveFirstPartyAnalyticsBackend(scope, {
      sink: "bigquery",
      table: "builder-3b0a2.analytics.first_party_analytics_events_raw",
    });

    expect(putScopedSettingRecord).toHaveBeenCalledWith(
      { email: "owner@example.com", orgId: "org_builder" },
      "first-party-analytics-backend",
      expect.objectContaining({
        model: { table: "builder-3b0a2.dbt_mart.fact_events" },
      }),
    );
  });
});
