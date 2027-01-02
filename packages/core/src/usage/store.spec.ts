import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { runWithRequestContext } from "../server/request-context.js";

const readDefaultAgentEngineSettingMock = vi.hoisted(() =>
  vi.fn<() => Promise<Record<string, unknown> | null>>(),
);

vi.mock("../agent/default-agent-engine.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../agent/default-agent-engine.js")
  >()),
  readDefaultAgentEngineSetting: readDefaultAgentEngineSettingMock,
}));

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

vi.mock("./alerts-store.js", () => ({
  enqueueUsageAlertEvaluation: vi.fn(),
}));

const {
  builderCreditsFromCostCents,
  calculateCost,
  hasModelPricing,
  UnpricedModelError,
  usageBillingForEngine,
  deploymentUsageBilling,
  MIXED_USAGE_BILLING,
  recordUsage,
  resolveUsageAppKey,
  getUserUsageCents,
  getUsageSummary,
} = await import("./store.js");
const { listAppUsageMetrics } = await import("./metrics-store.js");

beforeEach(async () => {
  readDefaultAgentEngineSettingMock.mockReset();
  readDefaultAgentEngineSettingMock.mockResolvedValue(null);
  let randomCursor = 0;
  vi.spyOn(Math, "random").mockImplementation(() => {
    randomCursor = (randomCursor + 1) % 1000;
    return randomCursor / 1000;
  });

  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await pglite.exec(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at BIGINT NOT NULL
  )`);
  await pglite.exec(`CREATE TABLE IF NOT EXISTS token_usage (
    id BIGINT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    input_tokens BIGINT NOT NULL DEFAULT 0,
    output_tokens BIGINT NOT NULL DEFAULT 0,
    cache_read_tokens BIGINT NOT NULL DEFAULT 0,
    cache_write_tokens BIGINT NOT NULL DEFAULT 0,
    cache_write_1h_tokens BIGINT NOT NULL DEFAULT 0,
    cost_cents_x100 BIGINT NOT NULL DEFAULT 0,
    builder_credits_used NUMERIC,
    engine_name TEXT,
    cost_source TEXT NOT NULL DEFAULT 'estimated',
    model TEXT NOT NULL DEFAULT '',
    label TEXT NOT NULL DEFAULT 'chat',
    app TEXT NOT NULL DEFAULT '',
    ref_id TEXT NOT NULL DEFAULT '',
    org_id TEXT,
    run_id TEXT,
    thread_id TEXT,
    task_id TEXT,
    integration_scope_id TEXT,
    source_platform TEXT,
    source_id TEXT,
    created_at BIGINT NOT NULL
  )`);
  await pglite.exec(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at BIGINT NOT NULL
  )`);
  for (const key of [
    "AGENT_NATIVE_APP_ID",
    "APP_ID",
    "AGENT_APP",
    "APP_NAME",
  ]) {
    delete process.env[key];
  }
});

afterEach(async () => {
  await pglite.close();
  vi.restoreAllMocks();
});

describe("usage billing", () => {
  it("maps Builder hard costs to agent credits with margin", () => {
    expect(builderCreditsFromCostCents(100)).toBe(25);
    expect(builderCreditsFromCostCents(1)).toBe(0.25);
  });

  it("rounds Builder credits up to the same precision as ai-services", () => {
    expect(builderCreditsFromCostCents(0.001)).toBe(0.001);
  });

  it("treats non-positive / non-finite cents as zero credits", () => {
    expect(builderCreditsFromCostCents(0)).toBe(0);
    expect(builderCreditsFromCostCents(-5)).toBe(0);
    expect(builderCreditsFromCostCents(Number.NaN)).toBe(0);
    expect(builderCreditsFromCostCents(Infinity)).toBe(0);
  });

  it("uses Builder credit display only for the Builder engine", () => {
    expect(usageBillingForEngine("builder").unit).toBe("builder-credits");
    expect(usageBillingForEngine("anthropic").unit).toBe("usd");
    expect(usageBillingForEngine(null).unit).toBe("usd");
    expect(usageBillingForEngine(undefined).unit).toBe("usd");
  });
});

describe("billing where commercial surfaces are hidden", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("presents credit and mixed billing as plain spend", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "hide" },
    });
    expect(usageBillingForEngine("builder")).toMatchObject({
      unit: "usd",
      label: "Estimated spend",
      shortLabel: "Cost",
    });
    expect(deploymentUsageBilling(MIXED_USAGE_BILLING).unit).toBe("usd");
    expect(usageBillingForEngine("anthropic").unit).toBe("usd");
  });

  it("keeps credit and mixed billing when the flag says show", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "show" },
    });
    expect(usageBillingForEngine("builder").unit).toBe("builder-credits");
    expect(deploymentUsageBilling(MIXED_USAGE_BILLING)).toBe(
      MIXED_USAGE_BILLING,
    );
  });
});

describe("calculateCost pricing tiers", () => {
  it("does not round tiny completed calls down to zero spend", () => {
    expect(calculateCost(10, 2, "claude-sonnet-4-5")).toBe(1);
  });

  it("returns 0 for a call with no tokens", () => {
    expect(calculateCost(0, 0, "claude-opus-4")).toBe(0);
  });

  it("prices opus higher than sonnet which is higher than haiku for the same tokens", () => {
    const opus = calculateCost(1_000_000, 1_000_000, "claude-opus-4-1");
    const sonnet = calculateCost(1_000_000, 1_000_000, "claude-sonnet-4-5");
    const haiku = calculateCost(1_000_000, 1_000_000, "claude-haiku-4-5");
    expect(opus).toBe(900_000);
    expect(sonnet).toBe(180_000);
    expect(haiku).toBe(60_000);
    expect(opus).toBeGreaterThan(sonnet);
    expect(sonnet).toBeGreaterThan(haiku);
  });

  it("refuses to price a model it has no rate for", () => {
    expect(hasModelPricing("some-future-model")).toBe(false);
    expect(() => calculateCost(1_000_000, 0, "some-future-model")).toThrow(
      UnpricedModelError,
    );
  });

  it("does not price an unlisted Claude version at a neighbouring rate", () => {
    for (const model of [
      "claude-opus-6",
      "claude-opus-4-9",
      "claude-sonnet-4-7",
      "claude-sonnet-6",
      "claude-haiku-5",
      "claude-haiku-6",
    ]) {
      expect([model, hasModelPricing(model)]).toEqual([model, false]);
    }
  });

  it("prices each listed Claude model from the Anthropic rate card", () => {
    const rates = (model: string) => [
      calculateCost(1_000_000, 0, model),
      calculateCost(0, 1_000_000, model),
      calculateCost(0, 0, model, 1_000_000),
      calculateCost(0, 0, model, 0, 1_000_000),
      calculateCost(0, 0, model, 0, 1_000_000, 1_000_000),
    ];
    expect(rates("claude-sonnet-5-5")).toEqual([
      20_000, 100_000, 1_000, 25_000, 40_000,
    ]);
    expect(rates("claude-sonnet-5")).toEqual([
      20_000, 100_000, 2_000, 25_000, 40_000,
    ]);
    expect(rates("claude-opus-5.5")).toEqual([
      40_000, 200_000, 2_000, 50_000, 80_000,
    ]);
    expect(rates("claude-opus-5")).toEqual([
      50_000, 250_000, 5_000, 62_500, 100_000,
    ]);
    expect(rates("claude-opus-4-5-20251101")).toEqual([
      50_000, 250_000, 5_000, 62_500, 100_000,
    ]);
    expect(rates("claude-opus-4-1-20250805")).toEqual([
      150_000, 750_000, 15_000, 187_500, 300_000,
    ]);
    expect(rates("claude-sonnet-4-20250514")).toEqual([
      30_000, 150_000, 3_000, 37_500, 60_000,
    ]);
    expect(rates("claude-haiku-4-5")).toEqual([
      10_000, 50_000, 1_000, 12_500, 20_000,
    ]);
    expect(rates("claude-mythos-5-1")).toEqual([
      100_000, 500_000, 2_500, 125_000, 200_000,
    ]);
  });

  it("keeps a dated Claude id on its major version instead of reading the date as a minor version", () => {
    const inputRate = (model: string) => calculateCost(1_000_000, 0, model);
    expect(inputRate("claude-fable-5-20261001")).toBe(100_000);
    expect(inputRate("claude-mythos-5-20261001")).toBe(100_000);
    expect(inputRate("claude-fable-5-2")).toBe(80_000);
    expect(inputRate("claude-fable-5-2-20261001")).toBe(80_000);
    expect(inputRate("claude-mythos-5-1-20261001")).toBe(100_000);
    expect(inputRate("claude-opus-5-20261001")).toBe(50_000);
    expect(inputRate("claude-sonnet-5-20261001")).toBe(20_000);
    expect(calculateCost(100_000, 0, "claude-haiku-5-5-20261001")).toBe(100);
    expect(hasModelPricing("claude-fable-5-3-20261001")).toBe(false);
    expect(hasModelPricing("claude-haiku-5-20261001")).toBe(false);
  });

  it("prices 5m and 1h cache writes separately within one call", () => {
    const cost = calculateCost(
      1_000_000,
      0,
      "claude-sonnet-5-5",
      0,
      600_000,
      200_000,
    );
    expect(cost).toBe(
      Math.round(
        (400_000 / 1_000_000) * 200 * 100 +
          (400_000 / 1_000_000) * 250 * 100 +
          (200_000 / 1_000_000) * 400 * 100,
      ),
    );
  });

  it("rejects more 1h cache writes than total cache writes", () => {
    expect(() =>
      calculateCost(1_000, 0, "claude-sonnet-5-5", 0, 100, 101),
    ).toThrow(RangeError);
  });

  it("bills the whole Haiku 5.5 request at the long-prompt tier above 100k tokens", () => {
    expect(calculateCost(100_000, 1_000, "claude-haiku-5-5")).toBe(
      Math.round(
        (100_000 / 1_000_000) * 10 * 100 + (1_000 / 1_000_000) * 50 * 100,
      ),
    );
    expect(calculateCost(100_001, 1_000, "claude-haiku-5-5")).toBe(
      Math.round(
        (100_001 / 1_000_000) * 50 * 100 + (1_000 / 1_000_000) * 250 * 100,
      ),
    );
    const cachedLongPrompt = calculateCost(
      150_000,
      0,
      "claude-haiku-5-5",
      100_000,
      20_000,
      20_000,
    );
    expect(cachedLongPrompt).toBe(
      Math.round(
        (30_000 / 1_000_000) * 50 * 100 +
          (100_000 / 1_000_000) * 5 * 100 +
          (20_000 / 1_000_000) * 100 * 100,
      ),
    );
  });

  it("prices cache read cheaper than cache write", () => {
    const read = calculateCost(0, 0, "claude-sonnet-4-5", 1_000_000, 0);
    const write = calculateCost(0, 0, "claude-sonnet-4-5", 0, 1_000_000);
    expect(read).toBe(3_000);
    expect(write).toBe(37_500);
    expect(write).toBeGreaterThan(read);
  });

  it("prices each input token once when most of the prompt was cached", () => {
    const cost = calculateCost(42_438, 285, "gpt-5.6-luna", 36_734, 5_701);

    const uncached = (3 / 1_000_000) * 20 * 100;
    const output = (285 / 1_000_000) * 120 * 100;
    const cacheRead = (36_734 / 1_000_000) * 2 * 100;
    const cacheWrite = (5_701 / 1_000_000) * 25 * 100;
    expect(cost).toBe(Math.round(uncached + output + cacheRead + cacheWrite));

    const doubleCounted =
      (42_438 / 1_000_000) * 20 * 100 + output + cacheRead + cacheWrite;
    expect(cost).toBeLessThan(doubleCounted);
  });

  it("prices an OpenAI cache write above the full input rate", () => {
    const write = calculateCost(1_000_000, 0, "gpt-5.6-luna", 0, 1_000_000);
    const fresh = calculateCost(1_000_000, 0, "gpt-5.6-luna", 0, 0);
    expect(write).toBe(2_500);
    expect(fresh).toBe(2_000);
    expect(write).toBeGreaterThan(fresh);
  });

  it("prices the current picker models from their providers' rates", () => {
    const perMillion = (model: string) => [
      calculateCost(1_000_000, 0, model),
      calculateCost(0, 1_000_000, model),
    ];
    expect(perMillion("gemini-4-hydrogen")).toEqual([15_000, 75_000]);
    expect(perMillion("google/gemini-4-neon")).toEqual([30_000, 150_000]);
    expect(calculateCost(1_000_000, 0, "google/gemini-4-neon", 1_000_000)).toBe(
      1_500,
    );
    expect(
      calculateCost(1_000_000, 0, "google/gemini-4-neon", 0, 1_000_000),
    ).toBe(0);
    expect(perMillion("gemini-4-argon")).toEqual([40_000, 200_000]);
    expect(perMillion("gemini-4-carbon")).toEqual([40_000, 200_000]);
    expect(perMillion("gpt-6-2-sol")).toEqual([20_000, 100_000]);
    expect(perMillion("gpt-6.2-astra")).toEqual([80_000, 400_000]);
    expect(perMillion("gpt-6-1-terra")).toEqual([10_000, 50_000]);
    expect(perMillion("gpt-6-luna")).toEqual([1_000, 5_000]);
    expect(perMillion("claude-fable-5-2")).toEqual([80_000, 400_000]);
    expect(perMillion("claude-fable-5-1")).toEqual([100_000, 500_000]);
  });

  it("never credits the bill when cache counts exceed the prompt", () => {
    expect(
      calculateCost(3, 0, "claude-sonnet-4-5", 36_734, 5_701),
    ).toBeGreaterThan(0);
  });

  it("charges the full rate throughout when there is no caching", () => {
    expect(calculateCost(1_000_000, 0, "claude-sonnet-4-5", 0, 0)).toBe(30_000);
  });
});

describe("recordUsage", () => {
  it("skips no-op writes when no tokens flowed", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 0,
      outputTokens: 0,
      model: "claude-sonnet-4-5",
    });
    const inserts = rawClient.execute.mock.calls.filter((c) => {
      const input = c[0] as string | { sql: string };
      const sql = typeof input === "string" ? input : input.sql;
      return /INSERT\s+INTO\s+token_usage/i.test(sql);
    });
    expect(inserts).toHaveLength(0);
  });

  it("persists a row and rolls it into the per-user total", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "claude-sonnet-4-5",
    });
    await expect(getUserUsageCents("a@example.com")).resolves.toBeCloseTo(300);
  });

  it("records a cache-only call (no input/output) instead of skipping it", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 1_000_000,
      cacheWriteTokens: 0,
      model: "claude-sonnet-4-5",
    });
    const summary = await getUsageSummary({ ownerEmail: "a@example.com" });
    expect(summary.totalCalls).toBe(1);
    expect(summary.totalCacheReadTokens).toBe(1_000_000);
    await expect(getUserUsageCents("a@example.com")).resolves.toBeCloseTo(30);
  });

  it("records an unpriced model as unavailable instead of estimating its cost", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      model: "some-future-model",
    });
    const row = (await pglite
      .prepare(`SELECT cost_cents_x100, cost_source FROM token_usage`)
      .get()) as { cost_cents_x100: number; cost_source: string };
    expect(row).toEqual({ cost_cents_x100: 0, cost_source: "unavailable" });
    const summary = await getUsageSummary({ ownerEmail: "a@example.com" });
    expect(summary.totalCost).toEqual({
      status: "unavailable",
      knownCents: 0,
      unavailableCalls: 1,
    });
  });

  it("keeps a reported cost for an unpriced model", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 50,
      model: "some-future-model",
      costCentsX100: 700,
    });
    const row = (await pglite
      .prepare(`SELECT cost_cents_x100, cost_source FROM token_usage`)
      .get()) as { cost_cents_x100: number; cost_source: string };
    expect(row).toEqual({ cost_cents_x100: 700, cost_source: "reported" });
  });

  it("prices explicit 1h cache writes at the 1h rate", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      cacheWriteTokens: 1_000_000,
      cacheWrite1hTokens: 1_000_000,
      model: "claude-opus-5-5",
    });
    await expect(getUserUsageCents("a@example.com")).resolves.toBeCloseTo(800);
  });

  it("persists the 1h cache write count on the row", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 1_000,
      outputTokens: 0,
      cacheWriteTokens: 600,
      cacheWrite1hTokens: 200,
      model: "claude-opus-5-5",
    });
    const row = (await pglite
      .prepare(
        `SELECT cache_write_tokens, cache_write_1h_tokens FROM token_usage`,
      )
      .get()) as Record<string, number>;
    expect(Number(row.cache_write_tokens)).toBe(600);
    expect(Number(row.cache_write_1h_tokens)).toBe(200);
  });

  it("stores the sum of per-call estimates instead of repricing the run total", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 130_000,
      outputTokens: 2_000,
      model: "claude-haiku-5-5",
      estimatedCostCentsX100: 123,
      unpricedCalls: 0,
    });
    const row = (await pglite
      .prepare(`SELECT cost_cents_x100, cost_source FROM token_usage`)
      .get()) as { cost_cents_x100: number; cost_source: string };
    expect(row).toEqual({ cost_cents_x100: 123, cost_source: "estimated" });
  });

  it("preserves known per-call spend when a run has unpriced calls", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 1_000,
      outputTokens: 100,
      model: "claude-haiku-5-5",
      estimatedCostCentsX100: 50,
      unpricedCalls: 1,
    });
    const row = (await pglite
      .prepare(`SELECT cost_cents_x100, cost_source FROM token_usage`)
      .get()) as { cost_cents_x100: number; cost_source: string };
    expect(row).toEqual({ cost_cents_x100: 50, cost_source: "unavailable" });

    const summary = await getUsageSummary({ ownerEmail: "a@example.com" });
    const partial = { status: "partial", knownCents: 0.5, unavailableCalls: 1 };
    expect(summary.totalCost).toEqual(partial);
    expect(summary.byModel[0]?.cost).toEqual(partial);
    expect(summary.byDay[0]?.cost).toEqual(partial);
  });

  it("supports the legacy positional 4-arg signature", async () => {
    await recordUsage("legacy@example.com", 1_000_000, 0, "claude-sonnet-4-5");
    await expect(getUserUsageCents("legacy@example.com")).resolves.toBeCloseTo(
      300,
    );
  });

  it("defaults label to 'chat' and resolves app from AGENT_APP env", async () => {
    process.env.AGENT_APP = "mail";
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 50,
      model: "claude-sonnet-4-5",
    });
    const summary = await getUsageSummary({ ownerEmail: "a@example.com" });
    expect(summary.byLabel.map((b) => b.key)).toContain("chat");
    expect(summary.byApp.map((b) => b.key)).toContain("mail");
  });

  it("explicit label/app override the env fallback", async () => {
    process.env.AGENT_APP = "mail";
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 50,
      model: "claude-sonnet-4-5",
      label: "automation",
      app: "calendar",
    });
    const summary = await getUsageSummary({ ownerEmail: "a@example.com" });
    expect(summary.byLabel.map((b) => b.key)).toEqual(["automation"]);
    expect(summary.byApp.map((b) => b.key)).toEqual(["calendar"]);
  });

  it("persists run/thread/task attribution onto the row", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 50,
      model: "claude-sonnet-4-5",
      runId: "run-abc",
      threadId: "thread-xyz",
      taskId: "task-42",
      orgId: "org-7",
    });
    const row = (await pglite
      .prepare(`SELECT run_id, thread_id, task_id, org_id FROM token_usage`)
      .get()) as Record<string, string | null>;
    expect(row).toEqual({
      run_id: "run-abc",
      thread_id: "thread-xyz",
      task_id: "task-42",
      org_id: "org-7",
    });
  });

  it("inherits the organization from the active request when omitted", async () => {
    await runWithRequestContext(
      { userEmail: "a@example.com", orgId: "org-7" },
      () =>
        recordUsage({
          ownerEmail: "a@example.com",
          inputTokens: 100,
          outputTokens: 50,
          model: "claude-sonnet-4-5",
        }),
    );

    const row = (await pglite
      .prepare(`SELECT org_id FROM token_usage`)
      .get()) as {
      org_id: string | null;
    };
    expect(row.org_id).toBe("org-7");
  });

  it("leaves attribution NULL rather than empty-string when the caller omits it", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 50,
      model: "claude-sonnet-4-5",
    });
    const row = (await pglite
      .prepare(`SELECT run_id, thread_id, task_id FROM token_usage`)
      .get()) as Record<string, string | null>;
    expect(row).toEqual({ run_id: null, thread_id: null, task_id: null });
  });
});

describe("listAppUsageMetrics app scoping", () => {
  it("shows new and historical rows with no app identity", async () => {
    const now = Date.now();
    await pglite
      .prepare(
        `INSERT INTO token_usage
          (id, owner_email, input_tokens, output_tokens, cost_cents_x100,
           model, label, app, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        1,
        "a@example.com",
        100,
        25,
        500,
        "claude-sonnet-4-5",
        "chat",
        "",
        now - 1_000,
      );
    await pglite
      .prepare(
        `INSERT INTO token_usage
          (id, owner_email, input_tokens, output_tokens, cost_cents_x100,
           model, label, app, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        2,
        "a@example.com",
        900,
        0,
        0,
        "claude-sonnet-4-5",
        "chat",
        "other-app",
        now - 1_000,
      );
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 200,
      outputTokens: 50,
      model: "claude-sonnet-4-5",
    });

    const metrics = await listAppUsageMetrics(
      { sinceDays: 30 },
      { ownerEmail: "a@example.com", app: "" },
    );

    expect(metrics.totals).toMatchObject({
      calls: 2,
      inputTokens: 300,
      outputTokens: 75,
    });
    expect(metrics.recent).toHaveLength(2);
  });

  it("uses fractional Builder-reported credits and estimates only known Builder rows", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 25,
      costCentsX100: 4_000,
      builderCreditsUsed: 0.123,
      engineName: "builder",
      model: "claude-sonnet-4-5",
      label: "chat",
    });
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 25,
      costCentsX100: 2_000,
      engineName: "builder",
      model: "claude-sonnet-4-5",
      label: "automation",
    });

    const metrics = await listAppUsageMetrics(
      { sinceDays: 30, builderCreditsEnabled: true },
      { ownerEmail: "a@example.com", app: "" },
    );

    expect(metrics.totals.builderCredits).toBe(0.123);
    expect(metrics.totals.estimatedBuilderCredits).toBe(5);
    expect(
      metrics.byLabel.find((bucket) => bucket.key === "chat")?.builderCredits,
    ).toBe(0.123);
    expect(
      metrics.byLabel.find((bucket) => bucket.key === "automation")
        ?.estimatedBuilderCredits,
    ).toBe(5);
    expect(metrics.daily[0]?.builderCredits).toBe(0.123);
    expect(metrics.daily[0]?.estimatedBuilderCredits).toBe(5);
    expect(metrics.currentDay.credits).toBe(0.123);
    expect(metrics.currentDay.estimatedBuilderCredits).toBe(5);
  });

  it("keeps BYO-provider and unclassified spend in USD when Builder credits are enabled", async () => {
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 25,
      costCentsX100: 4_000,
      builderCreditsUsed: 0.123,
      engineName: "builder",
      model: "claude-sonnet-4-5",
      label: "chat",
    });
    await recordUsage({
      ownerEmail: "a@example.com",
      inputTokens: 100,
      outputTokens: 25,
      costCentsX100: 2_000,
      engineName: "ai-sdk:openai",
      model: "gpt-5.6-luna",
      label: "chat",
    });

    const metrics = await listAppUsageMetrics(
      { sinceDays: 30, builderCreditsEnabled: true },
      { ownerEmail: "a@example.com", app: "" },
    );

    expect(metrics.billing.unit).toBe("mixed");
    expect(metrics.totals.builderCredits).toBe(0.123);
    expect(metrics.totals.estimatedBuilderCredits).toBe(0);
    expect(metrics.totals.otherCostCents).toBe(20);
    expect(metrics.totals.otherCalls).toBe(1);
    expect(metrics.daily[0]?.builderCredits).toBe(0.123);
    expect(metrics.daily[0]?.otherCostCents).toBe(20);
    const recentOpenAi = metrics.recent.find(
      (row) => row.model === "gpt-5.6-luna",
    );
    expect(recentOpenAi?.engineName).toBe("ai-sdk:openai");
    expect(recentOpenAi?.builderCredits).toBeUndefined();
    expect(recentOpenAi?.otherCostCents).toBe(20);
  });

  it("includes historical legacy identities beside a stable app id", async () => {
    process.env.AGENT_NATIVE_APP_ID = "stable-app";
    process.env.AGENT_APP = "legacy-app";
    process.env.APP_NAME = "Legacy App";
    const now = Date.now();
    for (const [id, app] of [
      [1, "stable-app"],
      [2, "legacy-app"],
      [3, "Legacy App"],
    ] as const) {
      await pglite
        .prepare(
          `INSERT INTO token_usage
            (id, owner_email, input_tokens, output_tokens, cost_cents_x100,
             model, label, app, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          "a@example.com",
          100,
          25,
          500,
          "claude-sonnet-4-5",
          "chat",
          app,
          now - 1_000,
        );
    }

    const appKey = resolveUsageAppKey();
    const metrics = await listAppUsageMetrics(
      { sinceDays: 30 },
      { ownerEmail: "a@example.com", app: appKey },
    );

    expect(appKey).toBe("stable-app");
    expect(metrics.totals).toMatchObject({
      calls: 3,
      inputTokens: 300,
      outputTokens: 75,
    });
    expect(metrics.recent).toHaveLength(3);
  });
});

describe("getUserUsageCents scoping", () => {
  it("never sums another owner's spend into a user's total", async () => {
    await recordUsage({
      ownerEmail: "alice@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "claude-sonnet-4-5",
    });
    await recordUsage({
      ownerEmail: "bob@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "claude-opus-4-1",
    });
    await expect(getUserUsageCents("alice@example.com")).resolves.toBeCloseTo(
      300,
    );
    const bob = await getUserUsageCents("bob@example.com");
    expect(bob).toBeGreaterThan(300);
    await expect(getUserUsageCents("nobody@example.com")).resolves.toBe(0);
  });
});

describe("getUsageSummary", () => {
  it("aggregates totals and buckets and is scoped to the owner", async () => {
    await recordUsage({
      ownerEmail: "alice@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "claude-sonnet-4-5",
      label: "chat",
      app: "mail",
    });
    await recordUsage({
      ownerEmail: "alice@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "claude-sonnet-4-5",
      label: "chat",
      app: "mail",
    });
    await recordUsage({
      ownerEmail: "alice@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "claude-opus-4-1",
      label: "automation",
      app: "calendar",
    });
    await recordUsage({
      ownerEmail: "bob@example.com",
      inputTokens: 5_000_000,
      outputTokens: 0,
      model: "claude-opus-4-1",
      label: "chat",
      app: "mail",
    });

    const summary = await getUsageSummary({ ownerEmail: "alice@example.com" });

    expect(summary.totalCalls).toBe(3);
    expect(summary.totalInputTokens).toBe(3_000_000);

    const labels = Object.fromEntries(summary.byLabel.map((b) => [b.key, b]));
    expect(labels.chat.calls).toBe(2);
    expect(labels.automation.calls).toBe(1);
    expect(summary.byLabel[0].key).toBe("automation");

    expect(summary.byApp.map((b) => b.key).sort()).toEqual([
      "calendar",
      "mail",
    ]);

    expect(summary.byModel[0].key).toContain("opus");

    const labelCentsSum = summary.byLabel.reduce((n, b) => n + b.cents, 0);
    expect(summary.totalCents).toBeCloseTo(labelCentsSum);

    expect(summary.billing?.unit).toBe("usd");
  });

  it("filters by sinceMs while recent ignores the window", async () => {
    const now = Date.now();
    await pglite.exec(`CREATE TABLE IF NOT EXISTS token_usage (
        id BIGINT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        input_tokens BIGINT NOT NULL DEFAULT 0,
        output_tokens BIGINT NOT NULL DEFAULT 0,
        cache_read_tokens BIGINT NOT NULL DEFAULT 0,
        cache_write_tokens BIGINT NOT NULL DEFAULT 0,
        cost_cents_x100 BIGINT NOT NULL DEFAULT 0,
        model TEXT NOT NULL DEFAULT '',
        label TEXT NOT NULL DEFAULT 'chat',
        app TEXT NOT NULL DEFAULT '',
        created_at BIGINT NOT NULL
      )`);
    const oldTs = now - 200 * 86_400_000;
    await pglite
      .prepare(
        `INSERT INTO token_usage
          (id, owner_email, input_tokens, output_tokens, cost_cents_x100, model, label, app, created_at)
         VALUES (1, 'alice@example.com', 1000000, 0, 5000, 'claude-sonnet-4-5', 'chat', 'mail', ?)`,
      )
      .run(oldTs);

    await recordUsage({
      ownerEmail: "alice@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "claude-sonnet-4-5",
    });

    const windowed = await getUsageSummary({ ownerEmail: "alice@example.com" });
    expect(windowed.totalCalls).toBe(1);
    expect(windowed.recent.length).toBe(2);
    expect(windowed.recent[0].createdAt).toBeGreaterThan(
      windowed.recent[1].createdAt,
    );

    const wide = await getUsageSummary({
      ownerEmail: "alice@example.com",
      sinceMs: now - 365 * 86_400_000,
    });
    expect(wide.totalCalls).toBe(2);

    expect(wide.byDay).toHaveLength(2);
    expect(wide.byDay.map((d) => d.date)).toEqual(
      [...wide.byDay.map((d) => d.date)].sort(),
    );
    expect(wide.byDay[0].date).toBe(new Date(oldTs).toISOString().slice(0, 10));
    expect(wide.byDay.reduce((n, d) => n + d.calls, 0)).toBe(2);
  });

  it("returns empty buckets and zeroed totals for an owner with no usage", async () => {
    const summary = await getUsageSummary({ ownerEmail: "ghost@example.com" });
    expect(summary.totalCalls).toBe(0);
    expect(summary.totalCents).toBe(0);
    expect(summary.totalCost).toEqual({
      status: "known",
      knownCents: 0,
      unavailableCalls: 0,
    });
    expect(summary.byLabel).toEqual([]);
    expect(summary.byModel).toEqual([]);
    expect(summary.byApp).toEqual([]);
    expect(summary.byDay).toEqual([]);
    expect(summary.recent).toEqual([]);
  });

  it("keeps unavailable provider cost visible in every aggregate", async () => {
    await recordUsage({
      ownerEmail: "mixed@example.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "claude-sonnet-4-5",
      label: "chat",
    });
    await recordUsage({
      ownerEmail: "mixed@example.com",
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      model: "openai/gpt-oss-120b",
      label: "visual-recap",
      costSource: "unavailable",
    });

    const summary = await getUsageSummary({
      ownerEmail: "mixed@example.com",
    });

    expect(summary.totalCost).toEqual({
      status: "partial",
      knownCents: 300,
      unavailableCalls: 1,
    });
    expect(
      summary.byModel.find((bucket) => bucket.key === "openai/gpt-oss-120b")
        ?.cost,
    ).toEqual({
      status: "unavailable",
      knownCents: 0,
      unavailableCalls: 1,
    });
    expect(summary.byDay[0]?.cost.status).toBe("partial");
  });
});

describe("recordUsage refId + cost override", () => {
  it("replaces a prior row with the same (label, refId) rather than duplicating", async () => {
    await recordUsage({
      ownerEmail: "u@x.com",
      inputTokens: 100,
      outputTokens: 10,
      model: "gpt-5.6-sol",
      label: "visual-recap",
      refId: "recap-1",
    });
    await recordUsage({
      ownerEmail: "u@x.com",
      inputTokens: 200,
      outputTokens: 20,
      model: "gpt-5.6-sol",
      label: "visual-recap",
      refId: "recap-1",
    });
    const rows = (await pglite
      .prepare(
        "SELECT input_tokens FROM token_usage WHERE label = 'visual-recap' AND ref_id = 'recap-1'",
      )
      .all()) as Array<{ input_tokens: number }>;
    expect(rows).toHaveLength(1);
    expect(rows[0].input_tokens).toBe(200);
  });

  it("retains the prior same-ref row when its replacement insert fails", async () => {
    await recordUsage({
      ownerEmail: "u@x.com",
      inputTokens: 100,
      outputTokens: 10,
      model: "gpt-5.6-sol",
      label: "a2a",
      refId: "task-1:attempt-1",
      orgId: "org-a",
    });
    await pglite.exec(
      "ALTER TABLE token_usage ADD CONSTRAINT reject_test_usage CHECK (input_tokens <> 999)",
    );

    await expect(
      recordUsage({
        ownerEmail: "u@x.com",
        inputTokens: 999,
        outputTokens: 99,
        model: "gpt-5.6-sol",
        label: "a2a",
        refId: "task-1:attempt-1",
        orgId: "org-a",
      }),
    ).rejects.toThrow();

    const rows = await pglite
      .prepare(
        "SELECT owner_email, org_id, input_tokens, output_tokens FROM token_usage WHERE label = 'a2a' AND ref_id = 'task-1:attempt-1'",
      )
      .all();
    expect(rows).toEqual([
      {
        owner_email: "u@x.com",
        org_id: "org-a",
        input_tokens: 100,
        output_tokens: 10,
      },
    ]);
  });

  it("deduplicates a refId only within the same organization", async () => {
    await runWithRequestContext(
      { userEmail: "a@example.com", orgId: "org-a" },
      () =>
        recordUsage({
          ownerEmail: "a@example.com",
          inputTokens: 100,
          outputTokens: 10,
          model: "gpt-5.6-sol",
          label: "visual-recap",
          refId: "shared-recap",
        }),
    );
    await runWithRequestContext(
      { userEmail: "b@example.com", orgId: "org-b" },
      () =>
        recordUsage({
          ownerEmail: "b@example.com",
          inputTokens: 200,
          outputTokens: 20,
          model: "gpt-5.6-sol",
          label: "visual-recap",
          refId: "shared-recap",
        }),
    );

    const rows = (await pglite
      .prepare(
        "SELECT org_id, input_tokens FROM token_usage WHERE label = 'visual-recap' AND ref_id = 'shared-recap' ORDER BY org_id",
      )
      .all()) as Array<{ org_id: string; input_tokens: number }>;
    expect(rows).toEqual([
      { org_id: "org-a", input_tokens: 100 },
      { org_id: "org-b", input_tokens: 200 },
    ]);
  });

  it("replaces a legacy unscoped refId when an organization is available", async () => {
    await pglite
      .prepare(
        `INSERT INTO token_usage
          (id, owner_email, input_tokens, output_tokens, model, label, ref_id, org_id, created_at)
         VALUES (1, 'legacy@example.com', 100, 10, 'gpt-5.6-sol', 'visual-recap', 'legacy-recap', NULL, ?)`,
      )
      .run(Date.now());

    await runWithRequestContext(
      { userEmail: "owner@example.com", orgId: "org-a" },
      () =>
        recordUsage({
          ownerEmail: "owner@example.com",
          inputTokens: 200,
          outputTokens: 20,
          model: "gpt-5.6-sol",
          label: "visual-recap",
          refId: "legacy-recap",
        }),
    );

    const rows = (await pglite
      .prepare(
        "SELECT org_id, input_tokens FROM token_usage WHERE label = 'visual-recap' AND ref_id = 'legacy-recap'",
      )
      .all()) as Array<{ org_id: string | null; input_tokens: number }>;
    expect(rows).toEqual([{ org_id: "org-a", input_tokens: 200 }]);
  });

  it("stores a precomputed costCentsX100 verbatim instead of deriving from tokens", async () => {
    await recordUsage({
      ownerEmail: "u@x.com",
      inputTokens: 1_000_000,
      outputTokens: 0,
      model: "gpt-5.6-sol",
      label: "visual-recap",
      refId: "recap-2",
      costCentsX100: 4242,
    });
    const row = (await pglite
      .prepare(
        "SELECT cost_cents_x100 AS c FROM token_usage WHERE ref_id = 'recap-2'",
      )
      .get()) as { c: number };
    expect(row.c).toBe(4242);
  });

  it("records token counts without fabricated spend when cost is unavailable", async () => {
    await recordUsage({
      ownerEmail: "u@x.com",
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      model: "deepseek-chat",
      label: "visual-recap",
      refId: "recap-compatible",
      costSource: "unavailable",
    });
    const row = (await pglite
      .prepare(
        "SELECT cost_cents_x100 AS cost, cost_source AS source FROM token_usage WHERE ref_id = 'recap-compatible'",
      )
      .get()) as { cost: number; source: string };

    expect(row).toEqual({ cost: 0, source: "unavailable" });
  });

  it("does not dedup rows that carry no refId", async () => {
    await recordUsage({
      ownerEmail: "u@x.com",
      inputTokens: 1,
      outputTokens: 1,
      model: "m",
      label: "chat",
    });
    await recordUsage({
      ownerEmail: "u@x.com",
      inputTokens: 1,
      outputTokens: 1,
      model: "m",
      label: "chat",
    });
    const rows = await pglite
      .prepare("SELECT id FROM token_usage WHERE label = 'chat'")
      .all();
    expect(rows).toHaveLength(2);
  });
});
