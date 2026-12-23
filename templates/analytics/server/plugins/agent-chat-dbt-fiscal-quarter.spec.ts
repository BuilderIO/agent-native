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
vi.mock("../lib/analytics-mcp", () => ({ ANALYTICS_MCP: {} }));
vi.mock("../lib/analytics-memory-capture.js", () => ({
  enqueueAnalyticsMemoryCapture: vi.fn(),
}));
vi.mock("../lib/credential-keys", () => ({ credentialProviderConfigs: [] }));
vi.mock("../lib/production-serverless-runtime.js", () => ({
  isProductionServerlessRuntime: vi.fn(() => false),
}));

import { realDataFinalGuard } from "./agent-chat";

type QuarterRange = { startDate: string; endDate: string };
type Period = { grain: string; which: "current" | "previous" };

// With a period, the action read the range from dbt's time spine.
function quarterContext(input: {
  question: string;
  range: QuarterRange;
  runStartedAt: string;
  period?: Period;
  grains?: string[];
}): AgentLoopFinalResponseGuardContext {
  const grains = input.grains ?? ["DAY", "QUARTER", "fiscal_quarter"];
  const querySpec = {
    groupBy: [],
    timeRange: input.range,
    ...(input.period ? { period: input.period } : {}),
  };
  return {
    text: `s1s_created was 26 from ${input.range.startDate} to ${input.range.endDate}.`,
    requestText: input.question,
    runStartedAt: Date.parse(input.runStartedAt),
    retryCount: 0,
    executionMode: "act",
    assistantContent: [],
    toolCalls: [
      {
        toolCallId: "call-1",
        name: "query-dbt-semantic-metric",
        input: {
          metricName: "s1s_created",
          ...(input.period
            ? { period: input.period }
            : { timeRange: input.range }),
        },
      },
    ],
    toolResults: [
      {
        toolCallId: "call-1",
        name: "query-dbt-semantic-metric",
        isError: false,
        content: JSON.stringify({
          status: "success",
          metricName: "s1s_created",
          metric: {
            name: "s1s_created",
            type: "SIMPLE",
            description: "Deals that reached Stage 1.",
            dimensionsCount: 1,
            dimensionsTruncated: false,
            dimensions: [
              {
                name: "metric_time",
                queryableGranularities: grains,
              },
            ],
            queryableGranularities: grains,
          },
          querySpec,
          rows: [{ s1s_created: 26 }],
          truncated: false,
        }),
      },
    ],
  } as unknown as AgentLoopFinalResponseGuardContext;
}

function comparisonContext(input: {
  question: string;
  ranges: [QuarterRange, QuarterRange];
  runStartedAt: string;
  periods?: [Period, Period];
  grains?: string[];
}): AgentLoopFinalResponseGuardContext {
  const queries = input.ranges.map((range, index) => ({
    toolCallId: `call-${index + 1}`,
    context: quarterContext({
      ...input,
      range,
      ...(input.periods ? { period: input.periods[index] } : {}),
    }),
  }));
  return {
    ...quarterContext({ ...input, range: input.ranges[0] }),
    text: `s1s_created was 26 from ${input.ranges[0].startDate} and 20 from ${input.ranges[1].startDate}.`,
    toolCalls: queries.flatMap(({ toolCallId, context }) =>
      context.toolCalls.map((call) => ({ ...call, toolCallId })),
    ),
    toolResults: queries.flatMap(({ toolCallId, context }) =>
      context.toolResults.map((result) => ({ ...result, toolCallId })),
    ),
  };
}

const dateScopeRejection = {
  fallbackMessage: expect.stringContaining(
    "does not match the requested date range",
  ),
};

const CURRENT_FISCAL_QUARTER: Period = {
  grain: "fiscal_quarter",
  which: "current",
};
const PREVIOUS_FISCAL_QUARTER: Period = {
  grain: "fiscal_quarter",
  which: "previous",
};

describe("dbt fiscal quarter date scope", () => {
  it("accepts the fiscal quarter to date that dbt supplied", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created this quarter?",
          range: { startDate: "2026-11-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
          period: CURRENT_FISCAL_QUARTER,
        }),
      ),
    ).toBeNull();
  });

  it("accepts the previous fiscal quarter that dbt supplied for last quarter", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created last quarter?",
          range: { startDate: "2026-08-01", endDate: "2026-10-31" },
          runStartedAt: "2026-12-17T20:00:00Z",
          period: PREVIOUS_FISCAL_QUARTER,
        }),
      ),
    ).toBeNull();
  });

  it("carries a fiscal quarter across the calendar year", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "S1s QTD?",
          range: { startDate: "2026-11-01", endDate: "2027-01-10" },
          runStartedAt: "2027-01-10T20:00:00Z",
          period: CURRENT_FISCAL_QUARTER,
        }),
      ),
    ).toBeNull();
  });

  it("accepts the calendar quarter for a metric without a fiscal grain", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created this quarter?",
          range: { startDate: "2026-10-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
          grains: ["DAY", "QUARTER"],
        }),
      ),
    ).toBeNull();
  });

  it("rejects the calendar quarter when dbt defines a fiscal quarter for the metric", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created this quarter?",
          range: { startDate: "2026-10-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
        }),
      ),
    ).toMatchObject(dateScopeRejection);
  });

  it("rejects a calendar quarter-over-quarter comparison when dbt defines a fiscal quarter", () => {
    expect(
      realDataFinalGuard(
        comparisonContext({
          question: "Compare S1s this quarter vs last quarter.",
          ranges: [
            { startDate: "2026-10-01", endDate: "2026-12-17" },
            { startDate: "2026-07-01", endDate: "2026-09-30" },
          ],
          runStartedAt: "2026-12-17T20:00:00Z",
        }),
      ),
    ).toMatchObject(dateScopeRejection);
    expect(
      realDataFinalGuard(
        comparisonContext({
          question: "Compare S1s this quarter vs last quarter.",
          ranges: [
            { startDate: "2026-10-01", endDate: "2026-12-17" },
            { startDate: "2026-07-01", endDate: "2026-09-30" },
          ],
          runStartedAt: "2026-12-17T20:00:00Z",
          grains: ["DAY", "QUARTER"],
        }),
      ),
    ).toBeNull();
  });

  it("rejects fiscal dates the agent chose without asking dbt", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created this quarter?",
          range: { startDate: "2026-11-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
        }),
      ),
    ).toMatchObject(dateScopeRejection);
  });

  it("rejects the current fiscal quarter for last quarter", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created last quarter?",
          range: { startDate: "2026-11-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
          period: CURRENT_FISCAL_QUARTER,
        }),
      ),
    ).toMatchObject(dateScopeRejection);
  });

  it("rejects a period whose grain is not a quarter", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created this quarter?",
          range: { startDate: "2026-12-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
          period: { grain: "fiscal_month", which: "current" },
        }),
      ),
    ).toMatchObject(dateScopeRejection);
  });

  it("accepts dbt's fiscal quarters in a quarter-over-quarter comparison", () => {
    expect(
      realDataFinalGuard(
        comparisonContext({
          question: "Compare S1s this quarter vs last quarter.",
          ranges: [
            { startDate: "2026-11-01", endDate: "2026-12-17" },
            { startDate: "2026-08-01", endDate: "2026-10-31" },
          ],
          runStartedAt: "2026-12-17T20:00:00Z",
          periods: [CURRENT_FISCAL_QUARTER, PREVIOUS_FISCAL_QUARTER],
        }),
      ),
    ).toBeNull();
  });

  it("rejects fiscal comparison dates the agent chose without asking dbt", () => {
    expect(
      realDataFinalGuard(
        comparisonContext({
          question: "Compare S1s this quarter vs last quarter.",
          ranges: [
            { startDate: "2026-11-01", endDate: "2026-12-17" },
            { startDate: "2026-08-01", endDate: "2026-10-31" },
          ],
          runStartedAt: "2026-12-17T20:00:00Z",
        }),
      ),
    ).toMatchObject(dateScopeRejection);
  });
});
