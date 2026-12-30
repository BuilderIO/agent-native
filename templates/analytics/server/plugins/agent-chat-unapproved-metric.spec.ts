import type * as CoreServer from "@agent-native/core/server";
import type { AgentLoopFinalResponseGuardContext } from "@agent-native/core/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../register-secrets.js", () => ({}));
vi.mock("../lib/sigma-setup-secret-sweep.js", () => ({}));
vi.mock("@agent-native/core/org", () => ({
  getOrgContext: vi.fn(async () => ({ orgId: null })),
}));
vi.mock("@agent-native/core/server", async (importOriginal) => ({
  lazyActionModule: (await importOriginal<typeof CoreServer>())
    .lazyActionModule,
  loadActionsFromStaticRegistry: (await importOriginal<typeof CoreServer>())
    .loadActionsFromStaticRegistry,
  buildDeepLink: vi.fn(),
  createAgentChatPlugin: vi.fn(() => () => undefined),
  getRequestContext: vi.fn(() => ({})),
  getRequestOrgId: vi.fn(() => null),
  getRequestRunContext: vi.fn(() => null),
  getRequestUserEmail: vi.fn(() => "owner@example.test"),
}));
vi.mock("../../.generated/actions-registry.js", async () => {
  const { lazyActionModule } = await import("@agent-native/core/server");
  return {
    default: {
      bigquery: lazyActionModule(
        "bigquery",
        {
          readOnly: true,
          grounding: true,
          tool: { description: "Run warehouse SQL", parameters: {} },
        },
        () => Promise.reject(new Error("not loaded in this test")),
      ),
      "query-dbt-semantic-metric": lazyActionModule(
        "query-dbt-semantic-metric",
        {
          readOnly: true,
          grounding: true,
          tool: { description: "Query a dbt metric", parameters: {} },
        },
        () => Promise.reject(new Error("not loaded in this test")),
      ),
    },
  };
});
const catalogMatches = vi.hoisted(() => ({
  find: vi.fn(async (): Promise<unknown> => ({ status: "expired" })),
}));
vi.mock("../lib/analytics-agent-context", () => ({
  requestCatalogMatches: catalogMatches.find,
  retrieveAnalyticsPromptReferences: vi.fn(),
  summarizeAnalyticsRun: vi.fn(() => ({})),
}));
const catalogLoader = vi.hoisted(() => ({
  load: vi.fn(async (): Promise<unknown> => ({ status: "no-connection" })),
}));
vi.mock("../lib/dbt-metric-catalog", async (importOriginal) => ({
  dbtMetricLookupComplete: (
    await importOriginal<typeof import("../lib/dbt-metric-catalog")>()
  ).dbtMetricLookupComplete,
  loadDbtMetricCatalog: catalogLoader.load,
}));
vi.mock("../lib/analytics-mcp", () => ({ ANALYTICS_MCP: {} }));
vi.mock("../lib/analytics-memory-capture.js", () => ({
  enqueueAnalyticsMemoryCapture: vi.fn(),
}));
vi.mock("../lib/credential-keys", () => ({ credentialProviderConfigs: [] }));
vi.mock("../lib/production-serverless-runtime.js", () => ({
  isProductionServerlessRuntime: vi.fn(() => false),
}));

import type { RequestCatalogMatches } from "../lib/analytics-agent-context";
import type { DbtMetricLookup } from "../lib/dbt-metric-catalog";
import {
  dbtFinalResponseGuard,
  UNAPPROVED_METRIC_LABEL,
  UNCHECKED_METRIC_LABEL,
  unapprovedMetricGuard,
} from "./agent-chat";

const CATALOG: DbtMetricLookup = {
  status: "loaded",
  catalogs: [
    {
      status: "ready",
      totalItems: 1,
      connection: { id: "dbt_1", label: "dbt" },
      metrics: [
        {
          name: "s1s_created",
          description: "Deals that reached Stage 1.",
          dimensions: [],
          granularities: ["DAY"],
        },
      ],
    },
  ],
};

const APPROVED_WIN_RATE = {
  kind: "data-dictionary",
  origin: "data-dictionary",
  score: 10,
  matchedTerms: ["win", "rate"],
  id: "entry-1",
  metric: "Win rate",
  definition: "Closed won over closed deals.",
  approved: true,
};

const DBT_S1S = {
  kind: "data-dictionary",
  origin: "dbt-semantic-layer",
  score: 10,
  matchedTerms: ["s1s", "created"],
  id: "dbt-s1s_created",
  metric: "s1s_created",
  definition: "Deals that reached Stage 1.",
  dbtSemanticLayer: {
    metricName: "s1s_created",
    dimensions: [],
    granularities: ["DAY"],
    connections: [{ id: "dbt_1", label: "dbt" }],
  },
};

function searched(candidates: unknown[], complete = true) {
  return vi.fn(
    async () =>
      ({ status: "searched", complete, candidates }) as RequestCatalogMatches,
  );
}

function warehouseContext(
  input: {
    question?: string;
    draft?: string;
    retryCount?: number;
    extraResults?: unknown[];
    sqlTool?: string;
  } = {},
): AgentLoopFinalResponseGuardContext {
  return {
    text: input.draft ?? "Win rate last quarter was 7.3%.",
    requestText: input.question ?? "What was our win rate last quarter?",
    runStartedAt: Date.parse("2026-12-17T20:00:00Z"),
    retryCount: input.retryCount ?? 0,
    executionMode: "act",
    assistantContent: [],
    toolCalls: [
      {
        toolCallId: "sql-1",
        name: input.sqlTool ?? "bigquery",
        input: { sql: "SELECT 0.073 AS win_rate" },
      },
    ],
    toolResults: [
      ...(input.extraResults ?? []),
      {
        toolCallId: "sql-1",
        name: input.sqlTool ?? "bigquery",
        isError: false,
        content: JSON.stringify({
          rows: [{ win_rate: 0.073 }],
          totalRows: 1,
          truncated: false,
        }),
      },
    ],
  } as unknown as AgentLoopFinalResponseGuardContext;
}

const loadCatalog = async () => CATALOG;
const labeled = {
  exhaustedDraftPrefix: UNAPPROVED_METRIC_LABEL,
  maxRetries: 0,
};
const unchecked = {
  exhaustedDraftPrefix: UNCHECKED_METRIC_LABEL,
  maxRetries: 0,
};

describe("unapproved metric label", () => {
  it("labels a SQL answer when nothing approved defines the metric", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        loadCatalog,
        findMatches: searched([]),
      }),
    ).resolves.toMatchObject(labeled);
    expect(info).toHaveBeenCalledWith(
      "[analytics] approved-metric check outcome",
      expect.objectContaining({
        outcome: "labeled",
        reason: "no_approved_definition",
      }),
    );
    info.mockRestore();
  });

  it("sends the agent to the dbt metric that matches the question once", async () => {
    await expect(
      unapprovedMetricGuard(
        warehouseContext({
          question: "How many S1s were created last quarter?",
          draft: "There were 31 S1s last quarter.",
        }),
        { loadCatalog, findMatches: searched([DBT_S1S]) },
      ),
    ).resolves.toMatchObject({
      maxRetries: 1,
      exhaustedDraftPrefix: UNAPPROVED_METRIC_LABEL,
      retryMessage: expect.stringContaining("`s1s_created`"),
    });
    await expect(
      unapprovedMetricGuard(warehouseContext({ retryCount: 1 }), {
        loadCatalog,
        findMatches: searched([DBT_S1S]),
      }),
    ).resolves.toMatchObject(labeled);
  });

  it("leaves the answer when an approved definition matches the question", async () => {
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        loadCatalog,
        findMatches: searched([APPROVED_WIN_RATE, DBT_S1S]),
      }),
    ).resolves.toBeNull();
  });

  it("leaves the answer when the turn read an approved definition or queried dbt", async () => {
    const findMatches = searched([]);
    for (const extra of [
      {
        toolCallId: "find-1",
        name: "find-data",
        isError: false,
        content: JSON.stringify({ results: [APPROVED_WIN_RATE] }),
      },
      {
        toolCallId: "dbt-1",
        name: "query-dbt-semantic-metric",
        isError: false,
        content: JSON.stringify({
          status: "success",
          metricName: "s1s_created",
          rows: [],
        }),
      },
    ]) {
      await expect(
        unapprovedMetricGuard(warehouseContext({ extraResults: [extra] }), {
          loadCatalog,
          findMatches,
        }),
      ).resolves.toBeNull();
    }
    expect(findMatches).not.toHaveBeenCalled();
  });

  it("marks the answer unchecked, not unofficial, when the search cannot answer", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const cases: Array<{
      findMatches: () => Promise<RequestCatalogMatches>;
      catalog?: DbtMetricLookup;
    }> = [
      {
        findMatches: async () => {
          throw new Error("database unavailable");
        },
      },
      { findMatches: async () => ({ status: "expired" }) },
      { findMatches: searched([], false) },
      {
        findMatches: searched([]),
        catalog: { status: "unavailable", message: "502" },
      },
      {
        findMatches: searched([]),
        catalog: {
          status: "loaded",
          catalogs: [
            {
              status: "failed",
              message: "502",
              connection: { id: "dbt_1", label: "dbt" },
            },
          ],
        },
      },
    ];
    for (const { findMatches, catalog } of cases) {
      await expect(
        unapprovedMetricGuard(warehouseContext(), {
          loadCatalog: async () => catalog ?? CATALOG,
          findMatches,
        }),
      ).resolves.toMatchObject(unchecked);
    }
    warn.mockRestore();
  });

  it("checks answers calculated with Postgres SQL unless the user asked for Postgres", async () => {
    await expect(
      unapprovedMetricGuard(warehouseContext({ sqlTool: "query-postgres" }), {
        loadCatalog,
        findMatches: searched([]),
      }),
    ).resolves.toMatchObject(labeled);
    await expect(
      unapprovedMetricGuard(
        warehouseContext({
          sqlTool: "query-postgres",
          question: "Calculate our win rate last quarter from PostgreSQL.",
        }),
        { loadCatalog, findMatches: searched([]) },
      ),
    ).resolves.toBeNull();
  });

  it("checks results written in words", async () => {
    for (const draft of [
      "Revenue nearly doubled last quarter.",
      "There were no cancellations last quarter.",
    ]) {
      await expect(
        unapprovedMetricGuard(warehouseContext({ draft }), {
          loadCatalog,
          findMatches: searched([]),
        }),
      ).resolves.toMatchObject(labeled);
    }
  });

  it("skips drafts with no figures, orgs without dbt, and asked-for warehouse numbers", async () => {
    const findMatches = searched([]);
    await expect(
      unapprovedMetricGuard(
        warehouseContext({ draft: "The accounts are Acme and Globex." }),
        { loadCatalog, findMatches },
      ),
    ).resolves.toBeNull();
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        loadCatalog: async () => ({ status: "no-connection" }),
        findMatches,
      }),
    ).resolves.toBeNull();
    await expect(
      unapprovedMetricGuard(
        warehouseContext({
          question: "Calculate our win rate last quarter from BigQuery.",
        }),
        { loadCatalog, findMatches },
      ),
    ).resolves.toBeNull();
    expect(findMatches).not.toHaveBeenCalled();
  });

  it("runs from the final-answer guard on a warehouse-only turn", async () => {
    catalogLoader.load.mockResolvedValueOnce(CATALOG);
    catalogMatches.find.mockResolvedValueOnce({
      status: "searched",
      complete: true,
      candidates: [],
    });
    await expect(
      dbtFinalResponseGuard(warehouseContext()),
    ).resolves.toMatchObject(labeled);
  });
});
