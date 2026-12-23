import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { defineAction, type ActionRunContext } from "../action.js";
import type { AgentEngine, EngineEvent } from "./engine/types.js";
import { runAgentLoop, type ActionEntry } from "./production-agent.js";

function engineCalling(tool: string): AgentEngine {
  let step = 0;
  return {
    name: "test",
    label: "Test",
    defaultModel: "test",
    supportedModels: ["test"],
    capabilities: {
      thinking: false,
      promptCaching: false,
      vision: false,
      computerUse: false,
      parallelToolCalls: false,
    },
    async *stream(): AsyncIterable<EngineEvent> {
      if (step++ === 0) {
        yield { type: "tool-call", id: "call-1", name: tool, input: {} };
        yield { type: "stop", reason: "tool_use" };
        return;
      }
      yield {
        type: "assistant-content",
        parts: [{ type: "text", text: "Done." }],
      };
      yield { type: "stop", reason: "end_turn" };
    },
  };
}

async function deadlineSeenByTool(opts: {
  runSoftTimeoutMs: number;
  sliceElapsedMs: number;
  toolTimeoutMs?: number;
}): Promise<number> {
  let seen: { deadlineAt: number | undefined; calledAt: number } | undefined;
  const action = defineAction({
    description: "Wait on a peer",
    readOnly: true,
    schema: z.object({}),
    ...(opts.toolTimeoutMs ? { timeoutMs: opts.toolTimeoutMs } : {}),
    run: async (_args, ctx?: ActionRunContext) => {
      seen = { deadlineAt: ctx?.deadlineAt, calledAt: Date.now() };
      return "ok";
    },
  });
  await runAgentLoop({
    engine: engineCalling("wait-on-peer"),
    model: "test",
    systemPrompt: "Test",
    tools: [],
    messages: [{ role: "user", content: [{ type: "text", text: "Go" }] }],
    actions: { "wait-on-peer": action as unknown as ActionEntry },
    runSoftTimeoutMs: opts.runSoftTimeoutMs,
    budgetStartedAt: Date.now() - opts.sliceElapsedMs,
    send: vi.fn(),
    signal: new AbortController().signal,
  });
  if (!seen) throw new Error("tool was not called");
  if (seen.deadlineAt === undefined) throw new Error("tool got no deadline");
  return seen.deadlineAt - seen.calledAt;
}

describe("tool deadline", () => {
  it("ends a call started late in a 40s slice before the slice ends", async () => {
    const remainingMs = await deadlineSeenByTool({
      runSoftTimeoutMs: 40_000,
      sliceElapsedMs: 20_000,
    });

    // 35s tool ceiling from the slice start, not 35s from the call.
    expect(remainingMs).toBeLessThanOrEqual(15_000);
    expect(remainingMs).toBeGreaterThan(14_000);
  });

  it("uses the call's own timeout when it ends first", async () => {
    const remainingMs = await deadlineSeenByTool({
      runSoftTimeoutMs: 40_000,
      sliceElapsedMs: 0,
      toolTimeoutMs: 5_000,
    });

    expect(remainingMs).toBeLessThanOrEqual(5_000);
    expect(remainingMs).toBeGreaterThan(4_000);
  });
});
