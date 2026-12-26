import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

const rawClient = {
  execute: vi.fn(async (input: string | { sql: string; args?: unknown[] }) => {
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
  }),
};

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => rawClient,
  isProductionServerlessFunctionRuntime: () => false,
}));

const { resetAppConfigForTests } = await import("../app-config/index.js");
const { insertTraceSpan } = await import("../observability/store.js");
const { getUsageInsights, getUsageRun } = await import("./insights-store.js");
const { calculateCost } = await import("./store.js");

const OWNER = "owner@example.com";
const ACCESS = { ownerEmail: OWNER, orgId: null, app: "design" };
const MODEL = "claude-sonnet-5";

async function seedUsage(row: {
  id: number;
  runId: string | null;
  threadId: string;
  engineName?: string | null;
  builderCredits?: number | null;
  taskId?: string;
  owner?: string;
  model?: string;
  costX100?: number;
  costSource?: "reported" | "estimated" | "unavailable";
  input: number;
  output: number;
  read: number;
  write: number;
  write1h?: number;
}) {
  await pglite.exec(`INSERT INTO token_usage
    (id, owner_email, input_tokens, output_tokens, cache_read_tokens,
     cache_write_tokens, cache_write_1h_tokens, cost_cents_x100, builder_credits_used, engine_name,
     cost_source, model, app, run_id, thread_id, task_id, created_at)
    VALUES (${row.id}, '${row.owner ?? OWNER}', ${row.input}, ${row.output},
     ${row.read}, ${row.write}, ${row.write1h ?? 0}, ${row.costX100 ?? 100},
     ${row.builderCredits == null ? "NULL" : row.builderCredits},
     ${row.engineName === null ? "NULL" : `'${row.engineName ?? "external"}'`},
     '${row.costSource ?? "reported"}', '${row.model ?? MODEL}',
     'design', ${row.runId === null ? "NULL" : `'${row.runId}'`},
     '${row.threadId}', ${row.taskId ? `'${row.taskId}'` : "NULL"}, ${Date.now()})`);
}

let spanSeq = 0;
async function seedSpan(
  runId: string,
  spanType: "agent_run" | "llm_call" | "tool_call",
  name: string,
  tokens: {
    input?: number;
    output?: number;
    read?: number;
    write?: number;
    write1h?: number;
  } = {},
  status: "success" | "error" = "success",
  createdAt?: number,
) {
  spanSeq += 1;
  await insertTraceSpan({
    id: `span-${spanSeq}`,
    runId,
    threadId: "thread-1",
    userId: OWNER,
    parentSpanId: null,
    spanType,
    name,
    inputTokens: tokens.input ?? 0,
    outputTokens: tokens.output ?? 0,
    cacheReadTokens: tokens.read ?? 0,
    cacheWriteTokens: tokens.write ?? 0,
    cacheWrite1hTokens: tokens.write1h ?? 0,
    costCentsX100: 0,
    durationMs: 10,
    status,
    errorMessage: null,
    metadata: null,
    createdAt: createdAt ?? 1_000_000 + spanSeq * 1000,
  });
}

// One database for the file: the observability store caches that its tables exist.
beforeAll(async () => {
  resetAppConfigForTests();
  vi.stubEnv("AGENT_NATIVE_APP_ID", "design");
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await pglite.exec(`CREATE TABLE token_usage (
    id BIGINT PRIMARY KEY, owner_email TEXT NOT NULL,
    input_tokens BIGINT NOT NULL DEFAULT 0, output_tokens BIGINT NOT NULL DEFAULT 0,
    cache_read_tokens BIGINT NOT NULL DEFAULT 0, cache_write_tokens BIGINT NOT NULL DEFAULT 0,
    cache_write_1h_tokens BIGINT NOT NULL DEFAULT 0,
    cost_cents_x100 BIGINT NOT NULL DEFAULT 0,
    builder_credits_used DOUBLE PRECISION,
    engine_name TEXT,
    cost_source TEXT NOT NULL DEFAULT 'estimated', model TEXT NOT NULL DEFAULT '',
    label TEXT NOT NULL DEFAULT 'chat', app TEXT NOT NULL DEFAULT '', org_id TEXT,
    run_id TEXT, thread_id TEXT, task_id TEXT, created_at BIGINT NOT NULL)`);
  await pglite.exec(
    `CREATE TABLE chat_threads (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, preview TEXT, thread_data TEXT)`,
  );
  await pglite.exec(`CREATE TABLE org_members (org_id TEXT NOT NULL,
    email TEXT NOT NULL, role TEXT NOT NULL, federation_removal_pending_at BIGINT)`);
});

afterAll(async () => {
  resetAppConfigForTests();
  vi.unstubAllEnvs();
  await pglite.close();
});

async function requireRun(runId: string, access = ACCESS) {
  const run = await getUsageRun({ runId }, access);
  if (!run) throw new Error(`Run ${runId} was not found.`);
  return run;
}

describe("getUsageRun", () => {
  it("leaves billing unknown for legacy rows without engine metadata", async () => {
    await seedUsage({
      id: 100,
      runId: "run-legacy-billing",
      threadId: "thread-legacy-billing",
      engineName: null,
      input: 1_000,
      output: 100,
      read: 0,
      write: 0,
    });

    const run = await getUsageRun({ runId: "run-legacy-billing" }, ACCESS);

    expect(run!.billing).toEqual({
      providerCostUsd: null,
      providerCostSource: null,
      builderCredits: null,
      builderCreditsSource: null,
      incomplete: true,
    });
  });

  it("hides per-run totals when any usage row cannot be classified", async () => {
    await seedUsage({
      id: 101,
      runId: "run-partial-billing",
      threadId: "thread-partial-billing",
      engineName: "openai",
      costX100: 100,
      input: 1_000,
      output: 100,
      read: 0,
      write: 0,
    });
    await seedUsage({
      id: 102,
      runId: "run-partial-billing",
      threadId: "thread-partial-billing",
      engineName: null,
      costX100: 50,
      input: 500,
      output: 50,
      read: 0,
      write: 0,
    });

    const run = await getUsageRun({ runId: "run-partial-billing" }, ACCESS);

    expect(run!.billing).toEqual({
      providerCostUsd: null,
      providerCostSource: null,
      builderCredits: null,
      builderCreditsSource: null,
      incomplete: true,
    });
  });

  it("prices a context restart after a tool lookup and groups tools with their errors", async () => {
    await seedUsage({
      id: 1,
      runId: "run-1",
      threadId: "thread-1",
      input: 150_000,
      output: 1_000,
      read: 40_000,
      write: 110_000,
    });
    await seedSpan("run-1", "llm_call", MODEL, {
      input: 50_000,
      read: 40_000,
      write: 10_000,
    });
    await seedSpan("run-1", "tool_call", "tool-search");
    await seedSpan("run-1", "llm_call", MODEL, {
      input: 100_000,
      read: 0,
      write: 100_000,
    });
    await seedSpan("run-1", "tool_call", "export-html", {}, "error");

    const run = await getUsageRun({ runId: "run-1" }, ACCESS);

    expect(run!.turns.map((turn) => turn.restart?.cause ?? null)).toEqual([
      null,
      "tool-lookup",
    ]);
    expect(run!.restarts.byCause["tool-lookup"].count).toBe(1);
    expect(run!.restarts.cents).toBeGreaterThan(0);
    expect(run!.turns[1]!.toolCalls.map((call) => call.name)).toEqual([
      "export-html",
    ]);
    expect(run!.tools).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "export-html", failed: 1 }),
        expect.objectContaining({ name: "tool-search", calls: 1 }),
      ]),
    );
  });

  it("treats a cache that expired after an idle gap as expected, not a restart", async () => {
    await seedUsage({
      id: 5,
      runId: "run-idle",
      threadId: "thread-3",
      input: 150_000,
      output: 1_000,
      read: 40_000,
      write: 110_000,
    });
    await seedSpan(
      "run-idle",
      "llm_call",
      MODEL,
      { input: 50_000, read: 40_000, write: 10_000 },
      "success",
      10_000_000,
    );
    await seedSpan(
      "run-idle",
      "llm_call",
      MODEL,
      { input: 100_000, read: 0, write: 100_000 },
      "success",
      10_000_000 + 6 * 60_000,
    );

    const run = await getUsageRun({ runId: "run-idle" }, ACCESS);

    expect(run!.turns[1]!.cacheExpired).toBe(true);
    expect(run!.restarts.count).toBe(0);
  });

  it("keeps a six-minute gap inside a one-hour prompt cache", async () => {
    vi.stubEnv("AGENT_PROMPT_CACHE_TTL", "1h");
    await seedUsage({
      id: 40,
      runId: "run-idle-1h",
      threadId: "thread-4",
      input: 150_000,
      output: 1_000,
      read: 40_000,
      write: 110_000,
    });
    await seedSpan(
      "run-idle-1h",
      "llm_call",
      MODEL,
      { input: 50_000, read: 40_000, write: 10_000 },
      "success",
      10_000_000,
    );
    await seedSpan(
      "run-idle-1h",
      "llm_call",
      MODEL,
      { input: 100_000, read: 0, write: 100_000 },
      "success",
      10_000_000 + 6 * 60_000,
    );

    const run = await getUsageRun({ runId: "run-idle-1h" }, ACCESS);
    vi.stubEnv("AGENT_PROMPT_CACHE_TTL", "");

    expect(run!.turns[1]!.cacheExpired).toBe(false);
    expect(run!.restarts.count).toBe(1);
  });

  it("does not call a switch to another model a restart", async () => {
    await seedUsage({
      id: 43,
      runId: "run-switch",
      threadId: "thread-4b",
      input: 150_000,
      output: 1_000,
      read: 40_000,
      write: 10_000,
    });
    await seedSpan("run-switch", "llm_call", MODEL, {
      input: 50_000,
      read: 40_000,
      write: 10_000,
    });
    await seedSpan("run-switch", "llm_call", "claude-opus-5-5", {
      input: 100_000,
      read: 0,
      write: 100_000,
    });
    await seedSpan("run-switch", "llm_call", "claude-opus-5-5", {
      input: 101_000,
      read: 100_000,
      write: 1_000,
    });

    const run = await getUsageRun({ runId: "run-switch" }, ACCESS);

    expect(run!.restarts.count).toBe(0);
  });

  it("counts time saved by overlapping tool calls and errors the run recovered from", async () => {
    await seedUsage({
      id: 7,
      runId: "run-parallel",
      threadId: "thread-5",
      input: 2_000,
      output: 10,
      read: 0,
      write: 0,
    });
    await seedSpan("run-parallel", "agent_run", "agent_run");
    await seedSpan(
      "run-parallel",
      "llm_call",
      MODEL,
      { input: 1_000 },
      "success",
      20_000_000,
    );
    await seedSpan(
      "run-parallel",
      "tool_call",
      "search-docs",
      {},
      "success",
      20_001_000,
    );
    await seedSpan(
      "run-parallel",
      "tool_call",
      "read-file",
      {},
      "error",
      20_001_000,
    );
    await seedSpan(
      "run-parallel",
      "llm_call",
      MODEL,
      { input: 1_000 },
      "success",
      20_002_000,
    );

    const run = await getUsageRun({ runId: "run-parallel" }, ACCESS);

    expect(run!.parallel).toEqual({ calls: 2, savedMs: 10 });
    expect(run!.recoveredErrors).toBe(1);
  });

  it("does not flag a miss that cost less than half a cent", async () => {
    await seedUsage({
      id: 6,
      runId: "run-small",
      threadId: "thread-4",
      input: 3_000,
      output: 10,
      read: 1_000,
      write: 0,
    });
    await seedSpan("run-small", "llm_call", MODEL, {
      input: 1_000,
      read: 500,
      write: 0,
    });
    await seedSpan("run-small", "llm_call", MODEL, {
      input: 2_000,
      read: 0,
      write: 0,
    });

    const run = await getUsageRun({ runId: "run-small" }, ACCESS);

    expect(run!.restarts.count).toBe(0);
  });

  it("prices each model in a run at its own rate and reports the recorded spend", async () => {
    await seedUsage({
      id: 20,
      runId: "run-mixed",
      threadId: "thread-6",
      model: MODEL,
      costX100: 100,
      input: 100_000,
      output: 1_000,
      read: 0,
      write: 0,
    });
    await seedUsage({
      id: 21,
      runId: "run-mixed",
      threadId: "thread-6",
      model: "gpt-5",
      costX100: 300,
      input: 100_000,
      output: 1_000,
      read: 0,
      write: 0,
    });

    const run = await getUsageRun({ runId: "run-mixed" }, ACCESS);

    expect(run!.cost.totalCents).toBe(4);
    expect(run!.cost.estimatedCents).toBeCloseTo(
      (calculateCost(100_000, 1_000, MODEL) +
        calculateCost(100_000, 1_000, "gpt-5")) /
        100,
      2,
    );
  });

  it("marks per-run billing as mixed when reported and estimated rows are combined", async () => {
    await seedUsage({
      id: 24,
      runId: "run-mixed-billing",
      threadId: "thread-mixed-billing",
      costX100: 100,
      costSource: "reported",
      input: 1_000,
      output: 10,
      read: 0,
      write: 0,
    });
    await seedUsage({
      id: 25,
      runId: "run-mixed-billing",
      threadId: "thread-mixed-billing",
      costX100: 50,
      costSource: "estimated",
      input: 1_000,
      output: 10,
      read: 0,
      write: 0,
    });

    const run = await getUsageRun({ runId: "run-mixed-billing" }, ACCESS);

    expect(run!.billing.providerCostSource).toBe("mixed");
  });

  it("marks Builder credits as mixed when reported and estimated rows are combined", async () => {
    await pglite.exec(`INSERT INTO token_usage
      (id, owner_email, input_tokens, output_tokens, cache_read_tokens,
       cache_write_tokens, cost_cents_x100, cost_source, builder_credits_used,
       engine_name, model, app, run_id, thread_id, created_at)
      VALUES
      (26, '${OWNER}', 1000, 10, 0, 0, 100, 'reported', 2, 'builder', '${MODEL}',
       'design', 'run-mixed-credits', 'thread-mixed-credits', ${Date.now()}),
      (27, '${OWNER}', 1000, 10, 0, 0, 50, 'estimated', NULL, 'builder', '${MODEL}',
       'design', 'run-mixed-credits', 'thread-mixed-credits', ${Date.now()})`);

    const run = await getUsageRun({ runId: "run-mixed-credits" }, ACCESS);

    expect(run!.billing.builderCreditsSource).toBe("mixed");
  });

  it("reports provider cost but no Builder credits where commercial surfaces are hidden", async () => {
    await pglite.exec(`INSERT INTO token_usage
      (id, owner_email, input_tokens, output_tokens, cache_read_tokens,
       cache_write_tokens, cost_cents_x100, cost_source, builder_credits_used,
       engine_name, model, app, run_id, thread_id, created_at)
      VALUES
      (28, '${OWNER}', 1000, 10, 0, 0, 100, 'reported', 2, 'builder', '${MODEL}',
       'design', 'run-hidden-credits', 'thread-hidden-credits', ${Date.now()}),
      (29, '${OWNER}', 1000, 10, 0, 0, 300, 'reported', NULL, 'anthropic', '${MODEL}',
       'design', 'run-hidden-credits', 'thread-hidden-credits', ${Date.now()})`);
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "hide" },
    });
    try {
      const run = await getUsageRun({ runId: "run-hidden-credits" }, ACCESS);
      expect(run!.billing).toMatchObject({
        providerCostUsd: 0.03,
        builderCredits: null,
        builderCreditsSource: null,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("prices calls with no recorded cost from their tokens instead of as free", async () => {
    await seedUsage({
      id: 41,
      runId: "run-unpriced",
      threadId: "thread-6b",
      costX100: 100,
      input: 100_000,
      output: 1_000,
      read: 0,
      write: 0,
    });
    await seedUsage({
      id: 42,
      runId: "run-unpriced",
      threadId: "thread-6b",
      costX100: 0,
      costSource: "unavailable",
      input: 100_000,
      output: 1_000,
      read: 0,
      write: 0,
    });

    const run = await getUsageRun({ runId: "run-unpriced" }, ACCESS);

    expect(run!.cost.totalCents).toBeCloseTo(
      1 + calculateCost(100_000, 1_000, MODEL) / 100,
      2,
    );
  });

  it("prices a run's 1h cache writes at the 1h rate in its cost breakdown", async () => {
    await seedUsage({
      id: 9143,
      runId: "run-1h-writes",
      threadId: "thread-6c",
      input: 3_000,
      output: 0,
      read: 0,
      write: 3_000,
      write1h: 2_000,
    });

    const run = await requireRun("run-1h-writes");

    expect(run.cost.cacheWriteCents).toBeCloseTo(1.05, 5);
    expect(run.tokens.cacheWrite1hTokens).toBe(2_000);
  });

  describe("a model priced by each request's prompt size", () => {
    const LONG_PROMPT_MODEL = "claude-haiku-5-5";
    const call = {
      input: 90_000,
      output: 1_000,
      read: 60_000,
      write: 10_000,
      write1h: 4_000,
    };
    const perCallCx100 = calculateCost(
      call.input,
      call.output,
      LONG_PROMPT_MODEL,
      call.read,
      call.write,
      call.write1h,
    );
    const seedCalls = async (id: number, runId: string, withSpans: boolean) => {
      await seedUsage({
        id,
        runId,
        threadId: `thread-${runId}`,
        model: LONG_PROMPT_MODEL,
        costX100: perCallCx100 * 3,
        input: call.input * 3,
        output: call.output * 3,
        read: call.read * 3,
        write: call.write * 3,
        write1h: call.write1h * 3,
      });
      if (!withSpans) return;
      for (let index = 0; index < 3; index += 1) {
        await seedSpan(runId, "llm_call", LONG_PROMPT_MODEL, call);
      }
    };

    it("prices each traced call on its own, so summed prompts do not reach the long-prompt tier", async () => {
      await seedCalls(9210, "run-long-prompt-traced", true);

      const run = await requireRun("run-long-prompt-traced");

      const recordedCents = (perCallCx100 * 3) / 100;
      expect(run.cost.totalCents).toBeCloseTo(recordedCents, 5);
      expect(run.cost.splitKnown).toBe(true);
      expect(run.cost.estimatedCents).toBeCloseTo(recordedCents, 1);
      expect(
        run.cost.cacheReadCents +
          run.cost.cacheWriteCents +
          run.cost.uncachedInputCents +
          run.cost.outputCents,
      ).toBeCloseTo(run.cost.estimatedCents, 5);
      expect(run.cost.noCacheCents).toBeGreaterThan(run.cost.estimatedCents);
      expect(run.cost.noCacheCents).toBeLessThan(recordedCents * 3);
    });

    it("reports only the recorded spend when no per-call trace covers the tokens", async () => {
      await seedCalls(9211, "run-long-prompt-untraced", false);

      const run = await requireRun("run-long-prompt-untraced");

      const recordedCents = (perCallCx100 * 3) / 100;
      expect(run.cost).toEqual({
        cacheReadCents: 0,
        cacheWriteCents: 0,
        uncachedInputCents: 0,
        outputCents: 0,
        totalCents: recordedCents,
        estimatedCents: recordedCents,
        noCacheCents: recordedCents,
        splitKnown: false,
        costUnavailable: false,
      });
    });

    it("rolls a period up from recorded spend, not from summed prompts", async () => {
      const owner = "long-prompt-owner@example.com";
      await seedUsage({
        id: 9212,
        runId: "run-long-prompt-period",
        threadId: "thread-long-prompt-period",
        owner,
        model: LONG_PROMPT_MODEL,
        costX100: perCallCx100 * 3,
        input: call.input * 3,
        output: call.output * 3,
        read: call.read * 3,
        write: call.write * 3,
        write1h: call.write1h * 3,
      });

      const insights = await getUsageInsights(
        { sinceDays: 30 },
        { ...ACCESS, ownerEmail: owner },
      );

      const recordedCents = (perCallCx100 * 3) / 100;
      expect(insights.current.cost.totalCents).toBeCloseTo(recordedCents, 5);
      expect(insights.current.cost.estimatedCents).toBeCloseTo(
        recordedCents,
        5,
      );
      expect(insights.current.cost.splitKnown).toBe(false);
    });
  });

  it("marks a run and its period unavailable when a row could not be priced", async () => {
    const owner = "unpriced-owner@example.com";
    await seedUsage({
      id: 9220,
      runId: "run-unpriced-cost",
      threadId: "thread-unpriced-cost",
      owner,
      model: "unlisted-model",
      costX100: 250,
      costSource: "unavailable",
      input: 1_000,
      output: 100,
      read: 0,
      write: 0,
    });
    await seedUsage({
      id: 9221,
      runId: "run-priced-cost",
      threadId: "thread-priced-cost",
      owner,
      costX100: 500,
      input: 1_000,
      output: 100,
      read: 0,
      write: 0,
    });
    const access = { ...ACCESS, ownerEmail: owner };

    const unpriced = await getUsageRun({ runId: "run-unpriced-cost" }, access);
    const priced = await getUsageRun({ runId: "run-priced-cost" }, access);
    const insights = await getUsageInsights({ sinceDays: 30 }, access);

    expect(unpriced?.cost.costUnavailable).toBe(true);
    expect(unpriced?.cost.totalCents).toBe(2.5);
    expect(priced?.cost.costUnavailable).toBe(false);
    expect(priced?.cost.totalCents).toBe(5);
    expect(insights.current.cost.costUnavailable).toBe(true);
    expect(insights.current.cost.totalCents).toBe(7.5);
  });

  it("reports an unknown outcome when the run has no trace", async () => {
    await seedUsage({
      id: 22,
      runId: "run-untraced",
      threadId: "thread-7",
      input: 1_000,
      output: 10,
      read: 0,
      write: 0,
    });

    const run = await getUsageRun({ runId: "run-untraced" }, ACCESS);

    expect(run!.status).toBe("unknown");
    expect(run!.modelCalls).toBe(0);
  });

  it("does not diagnose restarts for a provider that never reports cache tokens", async () => {
    await seedUsage({
      id: 23,
      runId: "run-nocache",
      threadId: "thread-8",
      input: 200_000,
      output: 10,
      read: 0,
      write: 0,
    });
    await seedSpan("run-nocache", "llm_call", MODEL, { input: 100_000 });
    await seedSpan("run-nocache", "tool_call", "tool-search");
    await seedSpan("run-nocache", "llm_call", MODEL, { input: 100_000 });

    const run = await getUsageRun({ runId: "run-nocache" }, ACCESS);

    expect(run!.restarts.count).toBe(0);
  });

  it("returns nothing for a run outside the caller's usage scope", async () => {
    await seedUsage({
      id: 2,
      runId: "run-other",
      threadId: "thread-2",
      owner: "someone-else@example.com",
      input: 1_000,
      output: 10,
      read: 0,
      write: 0,
    });
    await seedSpan("run-other", "llm_call", MODEL, { input: 1_000 });

    expect(await getUsageRun({ runId: "run-other" }, ACCESS)).toBeNull();
  });
});

describe("getUsageInsights", () => {
  it("leaves usage that isn't tied to a prompt out of the prompt totals", async () => {
    const before = await getUsageInsights({ sinceDays: 30 }, ACCESS);
    await seedUsage({
      id: 30,
      runId: null,
      threadId: "thread-9",
      costX100: 50_000,
      input: 1_000,
      output: 10,
      read: 0,
      write: 0,
    });

    const after = await getUsageInsights({ sinceDays: 30 }, ACCESS);

    expect(after.current.cost.totalCents).toBe(before.current.cost.totalCents);
    expect(after.current.runs).toBe(before.current.runs);
  });

  it("labels each run with its own prompt and reply, without the hidden context block", async () => {
    await pglite.exec(`INSERT INTO chat_threads (id, owner_email, preview, thread_data) VALUES (
      'thread-1', '${OWNER}', 'first prompt', '${JSON.stringify({
        messages: [
          { message: { role: "user", content: "first prompt" } },
          {
            message: {
              role: "assistant",
              content: "ok",
              metadata: { custom: { turnId: "turn-a" } },
            },
          },
          {
            message: {
              role: "user",
              content:
                "second prompt\n\n<context>\nhidden app state\n</context>",
            },
          },
          {
            message: {
              role: "assistant",
              content: "done",
              metadata: { custom: { turnId: "turn-b" } },
            },
          },
        ],
      })}')`);
    await seedUsage({
      id: 3,
      runId: "run-a",
      threadId: "thread-1",
      taskId: "turn-a",
      input: 10,
      output: 1,
      read: 0,
      write: 0,
    });
    await seedUsage({
      id: 4,
      runId: "run-b",
      threadId: "thread-1",
      taskId: "turn-b",
      input: 10,
      output: 1,
      read: 0,
      write: 0,
    });

    const insights = await getUsageInsights({ sinceDays: 30 }, ACCESS);

    const prompts = Object.fromEntries(
      insights.runs.map((run) => [run.runId, run.prompt]),
    );
    expect(prompts["run-a"]).toBe("first prompt");
    expect(prompts["run-b"]).toBe("second prompt");
    expect((await getUsageRun({ runId: "run-b" }, ACCESS))!.reply).toBe("done");
  });

  it("does not read a prompt from a thread someone else owns", async () => {
    await pglite.exec(`INSERT INTO chat_threads (id, owner_email, preview, thread_data) VALUES (
      'thread-other', 'someone@else.example', 'secret', '${JSON.stringify({
        messages: [
          { message: { role: "user", content: "secret prompt" } },
          {
            message: {
              role: "assistant",
              content: "secret reply",
              metadata: { custom: { turnId: "turn-x" } },
            },
          },
        ],
      })}')`);
    await seedUsage({
      id: 44,
      runId: "run-other-thread",
      threadId: "thread-other",
      taskId: "turn-x",
      input: 10,
      output: 1,
      read: 0,
      write: 0,
    });

    const run = await getUsageRun({ runId: "run-other-thread" }, ACCESS);

    expect(run!.prompt).toBeNull();
    expect(run!.reply).toBeNull();
  });
});
