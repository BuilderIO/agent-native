import { expect, it, onTestFinished, vi } from "vitest";

import { registerErrorCaptureProvider } from "../server/capture-error.js";
import type { AgentEngine, EngineEvent } from "./engine/types.js";
import { runAgentLoop } from "./production-agent.js";
import type { AgentChatEvent } from "./types.js";

it("finishes once without a second model call when final verification throws synchronously", async () => {
  let calls = 0;
  const draft = "Unchecked analytics result";
  const engine: AgentEngine = {
    name: "test",
    label: "Test",
    defaultModel: "test-model",
    supportedModels: ["test-model"],
    capabilities: {
      thinking: false,
      promptCaching: false,
      vision: false,
      computerUse: false,
      parallelToolCalls: false,
    },
    async *stream(): AsyncIterable<EngineEvent> {
      calls++;
      yield { type: "text-delta", text: draft };
      yield {
        type: "assistant-content",
        parts: [{ type: "text", text: draft }],
      };
      yield { type: "stop", reason: "end_turn" };
    },
  };
  const events: AgentChatEvent[] = [];
  const failure = new Error("Analytics validation failed");
  const capture = vi.fn(() => "guard-error");
  onTestFinished(
    registerErrorCaptureProvider("sync-final-guard-test", capture),
  );
  const guard = vi.fn(() => {
    throw failure;
  });
  await runAgentLoop({
    engine,
    model: "test-model",
    systemPrompt: "system",
    tools: [],
    actions: {},
    messages: [
      { role: "user", content: [{ type: "text", text: "Show totals" }] },
    ],
    send: (event) => events.push(event),
    signal: new AbortController().signal,
    finalResponseGuard: guard,
  });
  expect(calls).toBe(1);
  expect(guard).toHaveBeenCalledTimes(1);
  expect(capture).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ message: "Internal Server Error" }),
    expect.objectContaining({
      route: "agent-chat",
      errorMessagePolicy: "omit",
      tags: expect.objectContaining({ phase: "final-response-guard" }),
    }),
  );
  expect(events.filter((event) => event.type !== "model_stream")).toEqual([
    { type: "text", text: draft },
    { type: "clear" },
    {
      type: "text",
      text: "I couldn't safely verify this response, so I can't present it as complete. Please retry.",
    },
    { type: "done" },
  ]);
});
