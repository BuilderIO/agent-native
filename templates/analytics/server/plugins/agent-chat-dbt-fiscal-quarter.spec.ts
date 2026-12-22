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

const FISCAL_DESCRIPTION =
  "Deals that reached Stage 1. Fiscal quarters: Q1 = Feb-Apr, Q2 = May-Jul, Q3 = Aug-Oct, Q4 = Nov-Jan.";

function quarterContext(input: {
  question: string;
  range: { startDate: string; endDate: string };
  runStartedAt: string;
  description?: string;
}): AgentLoopFinalResponseGuardContext {
  const querySpec = { groupBy: [], timeRange: input.range };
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
        input: { metricName: "s1s_created", timeRange: input.range },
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
            description: input.description ?? "Deals that reached Stage 1.",
            dimensionsCount: 1,
            dimensionsTruncated: false,
            dimensions: [
              {
                name: "metric_time",
                queryableGranularities: ["DAY", "QUARTER"],
              },
            ],
            queryableGranularities: ["DAY", "QUARTER"],
          },
          querySpec,
          rows: [{ s1s_created: 26 }],
          truncated: false,
        }),
      },
    ],
  } as unknown as AgentLoopFinalResponseGuardContext;
}

type QuarterRange = { startDate: string; endDate: string };

function comparisonContext(input: {
  question: string;
  ranges: [QuarterRange, QuarterRange];
  runStartedAt: string;
  description?: string;
}): AgentLoopFinalResponseGuardContext {
  const queries = input.ranges.map((range, index) => ({
    toolCallId: `call-${index + 1}`,
    context: quarterContext({ ...input, range }),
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

describe("dbt fiscal quarter date scope", () => {
  it("accepts the fiscal quarter to date that the metric's owner defines", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created this quarter?",
          range: { startDate: "2026-11-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
          description: FISCAL_DESCRIPTION,
        }),
      ),
    ).toBeNull();
  });

  it("accepts the previous fiscal quarter for last quarter", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created last quarter?",
          range: { startDate: "2026-08-01", endDate: "2026-10-31" },
          runStartedAt: "2026-12-17T20:00:00Z",
          description: FISCAL_DESCRIPTION,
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
          description: FISCAL_DESCRIPTION,
        }),
      ),
    ).toBeNull();
  });

  it("still accepts the calendar quarter", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created this quarter?",
          range: { startDate: "2026-10-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
          description: FISCAL_DESCRIPTION,
        }),
      ),
    ).toBeNull();
  });

  it("rejects a fiscal range when the metric defines no fiscal calendar", () => {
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

  it("accepts fiscal quarters in a quarter-over-quarter comparison", () => {
    expect(
      realDataFinalGuard(
        comparisonContext({
          question: "Compare S1s this quarter vs last quarter.",
          ranges: [
            { startDate: "2026-11-01", endDate: "2026-12-17" },
            { startDate: "2026-08-01", endDate: "2026-10-31" },
          ],
          runStartedAt: "2026-12-17T20:00:00Z",
          description: FISCAL_DESCRIPTION,
        }),
      ),
    ).toBeNull();
  });

  it("rejects fiscal comparison ranges when the metric defines no fiscal calendar", () => {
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

  it("rejects a range that starts off the fiscal quarter boundary", () => {
    expect(
      realDataFinalGuard(
        quarterContext({
          question: "How many S1s were created this quarter?",
          range: { startDate: "2026-12-01", endDate: "2026-12-17" },
          runStartedAt: "2026-12-17T20:00:00Z",
          description: FISCAL_DESCRIPTION,
        }),
      ),
    ).toMatchObject(dateScopeRejection);
  });
});
