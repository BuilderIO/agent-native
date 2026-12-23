import { describe, expect, it } from "vitest";

import type { AgentEngine, EngineEvent } from "./engine/types.js";
import { EngineError } from "./engine/types.js";
import { runAgentLoopWithMainChatInternalContinuations } from "./production-agent.js";
import type { AgentChatEvent } from "./types.js";

describe("gateway timeout continuation limit", () => {
  it.each([
    {
      maxContinuations: 20,
      expectedAttempts: 3,
      expectedRetryLabel: "Model did not respond — retrying (2/3)",
    },
    {
      maxContinuations: 2,
      expectedAttempts: 2,
      expectedRetryLabel: "Model did not respond — retrying (2/2)",
    },
  ])(
    "stops repeated timeouts with a clear failure at a $maxContinuations continuation limit",
    async ({ maxContinuations, expectedAttempts, expectedRetryLabel }) => {
      let streamCalls = 0;
      const events: AgentChatEvent[] = [];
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
          parallelToolCalls: true,
        },
        async *stream(opts): AsyncIterable<EngineEvent> {
          streamCalls += 1;
          opts.onModelDispatchStarted?.();
          throw new EngineError("Builder gateway timed out", {
            errorCode: "builder_gateway_timeout",
          });
        },
      };

      await expect(
        runAgentLoopWithMainChatInternalContinuations({
          engine,
          model: "test-model",
          systemPrompt: "system",
          tools: [],
          messages: [{ role: "user", content: [{ type: "text", text: "go" }] }],
          actions: {},
          send: (event) => events.push(event),
          signal: new AbortController().signal,
          maxContinuations,
        }),
      ).rejects.toMatchObject({
        errorCode: "gateway_timeout",
        providerRetryable: false,
        message: "The AI gateway timed out before the agent finished.",
      });

      expect(streamCalls).toBe(expectedAttempts);
      expect(events).toContainEqual({
        type: "activity",
        label: expectedRetryLabel,
      });
      expect(events.at(-1)).toEqual(
        expect.objectContaining({
          type: "text",
          text: expect.stringContaining(
            "The AI gateway timed out before the agent finished.",
          ),
        }),
      );
    },
  );

  it("keeps retrying timeouts that follow visible progress", async () => {
    let streamCalls = 0;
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
        parallelToolCalls: true,
      },
      async *stream(opts): AsyncIterable<EngineEvent> {
        streamCalls += 1;
        opts.onModelDispatchStarted?.();
        yield { type: "text-delta", text: `Part ${streamCalls}. ` };
        throw new EngineError("Builder gateway timed out", {
          errorCode: "builder_gateway_timeout",
        });
      },
    };

    await runAgentLoopWithMainChatInternalContinuations({
      engine,
      model: "test-model",
      systemPrompt: "system",
      tools: [],
      messages: [{ role: "user", content: [{ type: "text", text: "go" }] }],
      actions: {},
      send: () => undefined,
      signal: new AbortController().signal,
      maxContinuations: 5,
    }).catch(() => undefined);

    expect(streamCalls).toBe(5);
  });
});
