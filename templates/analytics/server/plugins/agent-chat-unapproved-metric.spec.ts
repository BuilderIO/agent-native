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
  getRequestUserEmail: vi.fn(() => null),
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
vi.mock("../lib/analytics-agent-context", () => ({
  retrieveAnalyticsPromptReferences: vi.fn(),
  summarizeAnalyticsRun: vi.fn(() => ({})),
}));
const catalogLoader = vi.hoisted(() => ({
  load: vi.fn(async (): Promise<unknown> => ({ status: "no-connection" })),
}));
vi.mock("../lib/dbt-metric-catalog", () => ({
  loadDbtMetricCatalog: catalogLoader.load,
}));
const prefetched = vi.hoisted(() => ({
  candidates: vi.fn((): readonly unknown[] => []),
}));
vi.mock("../lib/prefetched-catalog-candidates", () => ({
  prefetchedCatalogCandidates: prefetched.candidates,
}));
vi.mock("../lib/analytics-mcp", () => ({ ANALYTICS_MCP: {} }));
vi.mock("../lib/analytics-memory-capture.js", () => ({
  enqueueAnalyticsMemoryCapture: vi.fn(),
}));
vi.mock("../lib/credential-keys", () => ({ credentialProviderConfigs: [] }));
vi.mock("../lib/production-serverless-runtime.js", () => ({
  isProductionServerlessRuntime: vi.fn(() => false),
}));

import type { DbtMetricLookup } from "../lib/dbt-metric-catalog";
import {
  dbtFinalResponseGuard,
  parseUnapprovedMetricVerdict,
  UNAPPROVED_METRIC_LABEL,
  UNCHECKED_METRIC_LABEL,
  unapprovedMetricGuard,
} from "./agent-chat";

const CATALOG: DbtMetricLookup = {
  status: "loaded",
  catalogs: [
    {
      status: "ready",
      totalItems: 2,
      connection: { id: "dbt_1", label: "dbt" },
      metrics: [
        {
          name: "s1s_created",
          description: "Deals that reached Stage 1.",
          dimensions: [],
          granularities: ["DAY"],
        },
        {
          name: "builder_signups",
          description: "New Builder accounts created.",
          dimensions: [],
          granularities: ["DAY"],
        },
      ],
    },
  ],
};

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

function judge(reply: string) {
  return vi.fn(async () => ({ text: reply })) as never;
}

const labeled = {
  exhaustedDraftPrefix: UNAPPROVED_METRIC_LABEL,
  maxRetries: 0,
};
const unchecked = {
  exhaustedDraftPrefix: UNCHECKED_METRIC_LABEL,
  maxRetries: 0,
};

describe("unapproved metric label", () => {
  it("labels a warehouse metric that has no approved definition", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        complete: judge("UNAPPROVED"),
        loadCatalog: async () => CATALOG,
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

  it("sends the agent to the matching dbt metric once", async () => {
    const guard = await unapprovedMetricGuard(
      warehouseContext({
        question: "How many S1s were created last quarter?",
        draft: "There were 31 S1s last quarter.",
      }),
      { complete: judge("DBT s1s_created"), loadCatalog: async () => CATALOG },
    );
    expect(guard).toMatchObject({
      maxRetries: 1,
      exhaustedDraftPrefix: UNAPPROVED_METRIC_LABEL,
      retryMessage: expect.stringContaining("`s1s_created`"),
    });
  });

  it("labels the answer when the retry still skipped the dbt metric", async () => {
    await expect(
      unapprovedMetricGuard(warehouseContext({ retryCount: 1 }), {
        complete: judge("DBT s1s_created"),
        loadCatalog: async () => CATALOG,
      }),
    ).resolves.toMatchObject(labeled);
  });

  it("marks the answer unchecked when the check names a metric dbt does not have", async () => {
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        complete: judge("DBT win_rate"),
        loadCatalog: async () => CATALOG,
      }),
    ).resolves.toMatchObject(unchecked);
  });

  it("marks the answer unchecked, not unofficial, when the check fails or replies off-format", async () => {
    const failing = vi.fn(async () => {
      throw new Error("timeout");
    }) as never;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        complete: failing,
        loadCatalog: async () => CATALOG,
      }),
    ).resolves.toMatchObject(unchecked);
    error.mockRestore();
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        complete: judge("maybe"),
        loadCatalog: async () => CATALOG,
      }),
    ).resolves.toMatchObject(unchecked);
  });

  it("still labels when the dbt metric list could not be read", async () => {
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        complete: judge("UNAPPROVED"),
        loadCatalog: async () => ({ status: "unavailable", message: "502" }),
      }),
    ).resolves.toMatchObject(labeled);
  });

  it("leaves record lists and approved metrics unlabeled", async () => {
    for (const reply of ["NONE", "APPROVED"]) {
      await expect(
        unapprovedMetricGuard(warehouseContext(), {
          complete: judge(reply),
          loadCatalog: async () => CATALOG,
        }),
      ).resolves.toBeNull();
    }
  });

  it("gives the check the dbt metrics and approved definitions in this turn", async () => {
    const complete = vi.fn(async (_options: { input: string }) => ({
      text: "APPROVED",
    }));
    await unapprovedMetricGuard(
      warehouseContext({
        extraResults: [
          {
            toolCallId: "find-1",
            name: "find-data",
            isError: false,
            content: JSON.stringify({
              truncated: false,
              nextPage: null,
              results: [
                {
                  kind: "data-dictionary",
                  origin: "data-dictionary",
                  approved: true,
                  metric: "Win rate",
                  definition: "Closed won over closed deals.",
                },
              ],
            }),
          },
        ],
      }),
      { complete: complete as never, loadCatalog: async () => CATALOG },
    );
    const input = complete.mock.calls[0]?.[0].input;
    expect(input).toContain("s1s_created");
    expect(input).toContain("Closed won over closed deals.");
  });

  it("checks answers calculated with Postgres SQL", async () => {
    await expect(
      unapprovedMetricGuard(warehouseContext({ sqlTool: "query-postgres" }), {
        complete: judge("UNAPPROVED"),
        loadCatalog: async () => CATALOG,
      }),
    ).resolves.toMatchObject(labeled);
  });

  it("gives the check the approved definitions the prefetch put in the prompt", async () => {
    prefetched.candidates.mockReturnValueOnce([
      {
        kind: "data-dictionary",
        origin: "data-dictionary",
        approved: true,
        metric: "Win rate",
        definition: "Closed won over closed deals, from the prefetch.",
      },
    ]);
    const complete = vi.fn(async (_options: { input: string }) => ({
      text: "APPROVED",
    }));
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        complete: complete as never,
        loadCatalog: async () => CATALOG,
      }),
    ).resolves.toBeNull();
    expect(complete.mock.calls[0]?.[0].input).toContain(
      "Closed won over closed deals, from the prefetch.",
    );
  });

  it("skips the check for a draft with no figures", async () => {
    const complete = judge("UNAPPROVED");
    await expect(
      unapprovedMetricGuard(
        warehouseContext({ draft: "The accounts are Acme and Globex." }),
        { complete, loadCatalog: async () => CATALOG },
      ),
    ).resolves.toBeNull();
    expect(complete).not.toHaveBeenCalled();
  });

  it("skips the check without a dbt connection or when warehouse numbers were asked for", async () => {
    const complete = judge("UNAPPROVED");
    await expect(
      unapprovedMetricGuard(warehouseContext(), {
        complete,
        loadCatalog: async () => ({ status: "no-connection" }),
      }),
    ).resolves.toBeNull();
    await expect(
      unapprovedMetricGuard(
        warehouseContext({
          question: "Calculate our win rate last quarter from BigQuery.",
        }),
        { complete, loadCatalog: async () => CATALOG },
      ),
    ).resolves.toBeNull();
    expect(complete).not.toHaveBeenCalled();
  });

  it("reads only the four verdicts", () => {
    expect(parseUnapprovedMetricVerdict("DBT `s1s_created`")).toEqual({
      kind: "dbt",
      metricName: "s1s_created",
    });
    expect(parseUnapprovedMetricVerdict("approved")).toEqual({
      kind: "approved",
    });
    expect(parseUnapprovedMetricVerdict("YES")).toBeNull();
  });

  it("runs from the final-answer guard on a warehouse-only turn", async () => {
    catalogLoader.load.mockResolvedValueOnce(CATALOG);
    await expect(
      dbtFinalResponseGuard(warehouseContext(), judge("UNAPPROVED")),
    ).resolves.toMatchObject(labeled);
  });
});
