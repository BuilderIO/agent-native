import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const stmt = await pglite.prepare(input.sql);
      const args = (input.args ?? []) as unknown[];
      if (/^\s*select/i.test(input.sql)) {
        return { rows: await stmt.all(...args), rowsAffected: 0 };
      }
      const info = await stmt.run(...args);
      return { rows: [], rowsAffected: info.changes };
    },
  }),
  isProductionServerlessFunctionRuntime: () => false,
}));

const {
  getObservabilityOverview,
  getTraceSpansForRun,
  getTraceSummary,
  insertTraceSpan,
  upsertTraceSummary,
} = await import("./store.js");

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
});

afterAll(async () => {
  await pglite.close();
});

const NOW = Date.now();

function summary(runId: string, costUnavailable: boolean) {
  return {
    runId,
    threadId: `thread-${runId}`,
    userId: "alice@example.com",
    totalSpans: 2,
    llmCalls: 1,
    toolCalls: 0,
    successfulTools: 0,
    failedTools: 0,
    totalDurationMs: 10,
    totalCostCentsX100: 0,
    ...(costUnavailable ? { costUnavailable: true } : {}),
    totalInputTokens: 100,
    totalOutputTokens: 10,
    model: "claude-test",
    createdAt: NOW,
  };
}

describe("trace cost availability", () => {
  it("keeps an unpriced span apart from a priced span that cost nothing", async () => {
    const base = {
      runId: "run-spans",
      threadId: "thread-run-spans",
      userId: "alice@example.com",
      parentSpanId: null,
      spanType: "llm_call" as const,
      inputTokens: 100,
      outputTokens: 10,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      costCentsX100: 0,
      durationMs: 10,
      status: "success" as const,
      errorMessage: null,
      metadata: null,
      createdAt: NOW,
    };
    await insertTraceSpan({
      ...base,
      id: "span-unpriced",
      name: "claude-test",
      costUnavailable: true,
    });
    await insertTraceSpan({ ...base, id: "span-free", name: "free-model" });

    const spans = await getTraceSpansForRun("run-spans");

    expect(spans.find((span) => span.id === "span-unpriced")).toMatchObject({
      costCentsX100: 0,
      costUnavailable: true,
    });
    expect(spans.find((span) => span.id === "span-free")).not.toHaveProperty(
      "costUnavailable",
    );
  });

  it("flags a run summary whose spend is missing a call, and counts it in the overview", async () => {
    await upsertTraceSummary(summary("run-unpriced", true));
    await upsertTraceSummary(summary("run-priced", false));

    expect(await getTraceSummary("run-unpriced")).toMatchObject({
      costUnavailable: true,
    });
    expect(await getTraceSummary("run-priced")).not.toHaveProperty(
      "costUnavailable",
    );
    const overview = await getObservabilityOverview(NOW - 1000);
    expect(overview.totalRuns).toBe(2);
    expect(overview.costUnavailableRuns).toBe(1);
  });
});
