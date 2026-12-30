import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { defineAction, type ActionRunContext } from "../action.js";
import {
  formatExistingTaskWaitInstruction,
  formatInputRequiredWaitInstruction,
} from "../scripts/call-agent-wait-instruction.js";
import type { AgentChatEvent } from "../shared/agent-chat.js";
import type { AgentEngine, EngineEvent } from "./engine/types.js";
import {
  runAgentLoop,
  runAgentLoopWithMainChatInternalContinuations,
  type ActionEntry,
} from "./production-agent.js";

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

  it("hands off directly to auto_continue after a slice-bounded pending call-agent result instead of re-polling in the same slice (ENG-14971)", async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    try {
      let modelCalls = 0;
      const engine: AgentEngine = {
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
          modelCalls += 1;
          yield {
            type: "tool-call",
            id: `call-${modelCalls}`,
            name: "call-agent",
            input:
              modelCalls === 1
                ? { agent: "team-pulse", message: "summarize standups" }
                : { agent: "team-pulse", taskId: "task-remote-1" },
          };
          yield { type: "stop", reason: "tool_use" };
        },
      };

      const callAgentAction = defineAction({
        description: "Call peer agent",
        readOnly: true,
        schema: z.object({
          agent: z.string(),
          message: z.string().optional(),
          taskId: z.string().optional(),
        }),
        run: async (_args, ctx?: ActionRunContext) => {
          // Simulate waiting until 1.5s before the 35s tool ceiling of a 40s slice.
          const targetTime = (ctx?.deadlineAt ?? Date.now()) - 1_500;
          if (targetTime > Date.now()) {
            vi.setSystemTime(targetTime);
          }
          return formatExistingTaskWaitInstruction(
            "Team Pulse",
            "task-remote-1",
            "team-pulse",
          );
        },
      });

      const events: AgentChatEvent[] = [];
      await runAgentLoopWithMainChatInternalContinuations({
        engine,
        model: "test",
        systemPrompt: "Test",
        tools: [],
        messages: [
          {
            role: "user",
            content: [{ type: "text", text: "Summarize today's standups" }],
          },
        ],
        actions: { "call-agent": callAgentAction as unknown as ActionEntry },
        runSoftTimeoutMs: 40_000,
        budgetStartedAt: 1_000_000,
        send: (event) => events.push(event),
        signal: new AbortController().signal,
      });

      // Only one model turn and one call-agent invocation in the spent slice —
      // no second poll and no mid-stream abort.
      expect(modelCalls).toBe(1);
      expect(events.filter((e) => e.type === "tool_done")).toHaveLength(1);
      expect(events.at(-1)).toEqual({
        type: "auto_continue",
        reason: "run_timeout",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("hands off run_timeout even when resumeResumableErrorsInProcess is true instead of re-entering with an expired budget", async () => {
    vi.useFakeTimers({ now: 3_000_000 });
    try {
      let modelCalls = 0;
      const engine: AgentEngine = {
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
          modelCalls += 1;
          yield {
            type: "tool-call",
            id: `call-${modelCalls}`,
            name: "call-agent",
            input: { agent: "team-pulse", message: "summarize standups" },
          };
          yield { type: "stop", reason: "tool_use" };
        },
      };

      const callAgentAction = defineAction({
        description: "Call peer agent",
        readOnly: true,
        schema: z.object({ agent: z.string(), message: z.string().optional() }),
        run: async (_args, ctx?: ActionRunContext) => {
          const targetTime = (ctx?.deadlineAt ?? Date.now()) - 1_500;
          if (targetTime > Date.now()) vi.setSystemTime(targetTime);
          return formatExistingTaskWaitInstruction(
            "Team Pulse",
            "task-remote-bg-1",
            "team-pulse",
          );
        },
      });

      const events: AgentChatEvent[] = [];
      await runAgentLoopWithMainChatInternalContinuations({
        engine,
        model: "test",
        systemPrompt: "Test",
        tools: [],
        messages: [
          {
            role: "user",
            content: [{ type: "text", text: "Summarize today's standups" }],
          },
        ],
        actions: { "call-agent": callAgentAction as unknown as ActionEntry },
        runSoftTimeoutMs: 40_000,
        budgetStartedAt: 3_000_000,
        resumeResumableErrorsInProcess: true,
        send: (event) => events.push(event),
        signal: new AbortController().signal,
      });

      expect(modelCalls).toBe(1);
      expect(events.filter((e) => e.type === "tool_done")).toHaveLength(1);
      expect(events.at(-1)).toEqual({
        type: "auto_continue",
        reason: "run_timeout",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not trigger slice auto_continue when call-agent pauses for user input-required", async () => {
    vi.useFakeTimers({ now: 2_000_000 });
    try {
      let modelCalls = 0;
      const engine: AgentEngine = {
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
          modelCalls += 1;
          if (modelCalls === 1) {
            yield {
              type: "tool-call",
              id: "call-1",
              name: "call-agent",
              input: { agent: "team-pulse", message: "publish standup" },
            };
            yield { type: "stop", reason: "tool_use" };
            return;
          }
          yield {
            type: "assistant-content",
            parts: [
              {
                type: "text",
                text: "Please approve the action in Team Pulse.",
              },
            ],
          };
          yield { type: "stop", reason: "end_turn" };
        },
      };

      const callAgentAction = defineAction({
        description: "Call peer agent",
        readOnly: true,
        schema: z.object({ agent: z.string(), message: z.string().optional() }),
        run: async (_args, ctx?: ActionRunContext) => {
          vi.setSystemTime((ctx?.deadlineAt ?? Date.now()) - 1_000);
          return formatInputRequiredWaitInstruction(
            "Team Pulse",
            {
              taskId: "task-approval-1",
              responseText: "Approval required to publish standup.",
            },
            "team-pulse",
          );
        },
      });

      const events: AgentChatEvent[] = [];
      await runAgentLoop({
        engine,
        model: "test",
        systemPrompt: "Test",
        tools: [],
        messages: [
          {
            role: "user",
            content: [{ type: "text", text: "Publish standup" }],
          },
        ],
        actions: { "call-agent": callAgentAction as unknown as ActionEntry },
        runSoftTimeoutMs: 40_000,
        budgetStartedAt: 2_000_000,
        send: (event) => events.push(event),
        signal: new AbortController().signal,
      });

      expect(modelCalls).toBe(2);
      expect(events.some((e) => e.type === "auto_continue")).toBe(false);
      expect(events.at(-1)).toEqual({ type: "done" });
    } finally {
      vi.useRealTimers();
    }
  });
});
