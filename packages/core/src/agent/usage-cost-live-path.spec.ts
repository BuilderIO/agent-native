import { afterEach, describe, expect, it, vi } from "vitest";

import type { AgentEngine, EngineEvent } from "./engine/types.js";
import type { AgentLoopUsage } from "./production-agent.js";

function centsX100(perMillionCents: number, tokens: number): number {
  return (tokens / 1_000_000) * perMillionCents * 100;
}

async function runWithAnthropicUsage(
  model: string,
  usage: Record<string, unknown>,
) {
  const mockStream = {
    [Symbol.asyncIterator]: async function* () {},
    finalMessage: vi.fn().mockResolvedValue({
      content: [{ type: "text", text: "ok" }],
      stop_reason: "end_turn",
      usage,
    }),
  };
  vi.doMock("@anthropic-ai/sdk", () => ({
    default: class MockAnthropic {
      messages = { stream: vi.fn().mockReturnValue(mockStream) };
    },
  }));
  vi.resetModules();
  const { createAnthropicEngine } =
    await import("./engine/anthropic-engine.js");
  const { runAgentLoop } = await import("./production-agent.js");
  const calls: AgentLoopUsage[] = [];
  const total = await runAgentLoop({
    engine: createAnthropicEngine({ apiKey: "test" }),
    model,
    systemPrompt: "system",
    tools: [],
    messages: [{ role: "user", content: [{ type: "text", text: "go" }] }],
    actions: {},
    send: () => {},
    signal: new AbortController().signal,
    onUsage: (call) => calls.push(call),
  });
  return { total, calls };
}

describe("usage cost on the live Anthropic path", () => {
  afterEach(() => {
    vi.doUnmock("@anthropic-ai/sdk");
  });

  it("prices 1h cache writes from the API's per-TTL counts", async () => {
    const { total, calls } = await runWithAnthropicUsage("claude-opus-5-5", {
      input_tokens: 1_000,
      output_tokens: 500,
      cache_read_input_tokens: 2_000,
      cache_creation_input_tokens: 3_000,
      cache_creation: {
        ephemeral_5m_input_tokens: 1_000,
        ephemeral_1h_input_tokens: 2_000,
      },
    });

    const expected = Math.round(
      centsX100(400, 1_000) +
        centsX100(2000, 500) +
        centsX100(20, 2_000) +
        centsX100(500, 1_000) +
        centsX100(800, 2_000),
    );
    const allFiveMinute = Math.round(
      centsX100(400, 1_000) +
        centsX100(2000, 500) +
        centsX100(20, 2_000) +
        centsX100(500, 3_000),
    );
    expect(expected).not.toBe(allFiveMinute);
    expect(total).toMatchObject({
      cacheWriteTokens: 3_000,
      cacheWrite1hTokens: 2_000,
      estimatedCostCentsX100: expected,
      unpricedCalls: 0,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      cacheWrite1hTokens: 2_000,
      estimatedCostCentsX100: expected,
    });
  });

  it("keeps 5m pricing when the API reports only an aggregate write count", async () => {
    const { total } = await runWithAnthropicUsage("claude-opus-5-5", {
      input_tokens: 1_000,
      output_tokens: 0,
      cache_creation_input_tokens: 3_000,
    });

    expect(total.cacheWrite1hTokens).toBe(0);
    expect(total.estimatedCostCentsX100).toBe(
      Math.round(centsX100(400, 1_000) + centsX100(500, 3_000)),
    );
  });

  it("flags a model with no rate as unpriced at the source instead of estimating it", async () => {
    const { total, calls } = await runWithAnthropicUsage("claude-opus-9", {
      input_tokens: 1_000,
      output_tokens: 500,
      cache_creation_input_tokens: 3_000,
      cache_creation: {
        ephemeral_5m_input_tokens: 1_000,
        ephemeral_1h_input_tokens: 2_000,
      },
    });

    expect(total).toMatchObject({
      estimatedCostCentsX100: 0,
      unpricedCalls: 1,
    });
    expect(calls[0]).toMatchObject({ unpricedCalls: 1 });
  });
});

describe("usage cost across a multi-call run", () => {
  function engineEmitting(...usage: EngineEvent[]): AgentEngine {
    return {
      name: "test",
      label: "Test",
      defaultModel: "claude-haiku-5-5",
      supportedModels: ["claude-haiku-5-5"],
      capabilities: {
        thinking: false,
        promptCaching: false,
        vision: false,
        computerUse: false,
        parallelToolCalls: true,
      },
      async *stream(): AsyncIterable<EngineEvent> {
        yield* usage;
        yield {
          type: "assistant-content",
          parts: [{ type: "text", text: "done" }],
        };
        yield { type: "stop", reason: "end_turn" };
      },
    };
  }

  it("tiers Haiku 5.5 by each request's prompt, not by the run total", async () => {
    const { runAgentLoop } = await import("./production-agent.js");
    const total = await runAgentLoop({
      engine: engineEmitting(
        { type: "usage", inputTokens: 60_000, outputTokens: 1_000 },
        { type: "usage", inputTokens: 70_000, outputTokens: 1_000 },
      ),
      model: "claude-haiku-5-5",
      systemPrompt: "system",
      tools: [],
      messages: [{ role: "user", content: [{ type: "text", text: "go" }] }],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    });

    const perCall = (prompt: number) =>
      Math.round(centsX100(10, prompt) + centsX100(50, 1_000));
    const asOneRequest = Math.round(
      centsX100(50, 130_000) + centsX100(250, 2_000),
    );
    expect(total.inputTokens).toBe(130_000);
    expect(total.estimatedCostCentsX100).toBe(
      perCall(60_000) + perCall(70_000),
    );
    expect(total.estimatedCostCentsX100).not.toBe(asOneRequest);
  });

  it("keeps the 1h split and per-call cost when run usage is merged", async () => {
    const { mergeAgentLoopUsage } = await import("./production-agent.js");
    const total: AgentLoopUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      model: "claude-opus-5-5",
    };
    mergeAgentLoopUsage(total, {
      inputTokens: 100,
      outputTokens: 10,
      cacheReadTokens: 0,
      cacheWriteTokens: 60,
      cacheWrite1hTokens: 40,
      estimatedCostCentsX100: 7,
      unpricedCalls: 0,
      model: "claude-opus-5-5",
    });
    mergeAgentLoopUsage(total, {
      inputTokens: 100,
      outputTokens: 10,
      cacheReadTokens: 0,
      cacheWriteTokens: 20,
      cacheWrite1hTokens: 20,
      estimatedCostCentsX100: 5,
      unpricedCalls: 1,
      model: "claude-opus-5-5",
    });

    expect(total).toMatchObject({
      cacheWriteTokens: 80,
      cacheWrite1hTokens: 60,
      estimatedCostCentsX100: 12,
      unpricedCalls: 1,
    });
  });
});
