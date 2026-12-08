import { mockEvent } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fail } from "../action.js";
import {
  registerAnStudioChatHooks,
  tagAnStudioChatEngine,
} from "../server/an-studio-service-account.js";
import { runWithRequestContext } from "../server/request-context.js";
import type { AgentEngine } from "./engine/types.js";
import { createProductionAgentHandler } from "./production-agent.js";

describe("AN Studio chat limit", () => {
  let unregister: () => void;
  afterEach(() => unregister());

  it("refuses a turn over the daily limit with 429 an_studio_limit_reached before the model runs", async () => {
    const stream = vi.fn();
    const engine = {
      name: "builder",
      label: "Builder",
      defaultModel: "m",
      supportedModels: ["m"],
      capabilities: {
        thinking: false,
        promptCaching: false,
        vision: false,
        computerUse: false,
        parallelToolCalls: false,
      },
      stream,
    } as unknown as AgentEngine;
    tagAnStudioChatEngine(engine, {
      email: "an-service@example.com",
      orgId: null,
      anUserId: "an_user_1",
    });
    unregister = registerAnStudioChatHooks({
      assertWithinLimits: async () =>
        fail("Daily credit limit reached.", {
          errorCode: "an_studio_limit_reached",
          statusCode: 429,
        }),
      recordCredits: async () => {},
    });
    const handler = createProductionAgentHandler({
      systemPrompt: "Test",
      appId: "design",
      engine,
      actions: {},
      assertAiSetupReady: async () => {},
    });
    const event = mockEvent(
      new Request("http://app.example.com/_agent-native/agent-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: "hi", threadId: "t1" }),
      }),
    );

    await expect(
      runWithRequestContext({ userEmail: "new@example.com", run: {} }, () =>
        handler(event),
      ),
    ).rejects.toMatchObject({
      statusCode: 429,
      errorCode: "an_studio_limit_reached",
    });
    expect(stream).not.toHaveBeenCalled();
  });
});
