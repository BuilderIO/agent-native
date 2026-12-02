import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AGENT_CHAT_AI_SETUP_REQUIRED_CODE,
  AgentChatAiSetupRequiredError,
  resetAgentEngineReadinessForTests,
  requireAgentEngineConfiguredForDispatch,
} from "./agent-engine-readiness";

/**
 * The client gate that blocks a chat turn before any agent call.
 *
 * A status request that exceeds its deadline is unavailable, while a later valid answer within the
 * probe window must still allow dispatch. Missing and unavailable answers remain distinct.
 */
const status = (body: unknown) =>
  (async () =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as unknown as typeof fetch;

const neverAnswers = (() => new Promise(() => {})) as unknown as typeof fetch;
const throws = (async () => {
  throw new Error("cold start: the function did not answer");
}) as unknown as typeof fetch;

const answersAfter = (delayMs: number, body: unknown) =>
  (() =>
    new Promise<Response>((resolve) => {
      setTimeout(
        () =>
          resolve(
            new Response(JSON.stringify(body), {
              status: 200,
              headers: { "content-type": "application/json" },
            }),
          ),
        delayMs,
      );
    })) as unknown as typeof fetch;

const gate = (fetchImpl: typeof fetch, timeoutMs = 20) =>
  requireAgentEngineConfiguredForDispatch({
    source: { fetch: fetchImpl },
    timeoutMs,
  });

beforeEach(() => resetAgentEngineReadinessForTests());
afterEach(() => vi.useRealTimers());

describe("the chat readiness gate", () => {
  it("reports an unverified connection when the status answer is slower than the budget", async () => {
    const failure = await gate(neverAnswers).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AgentChatAiSetupRequiredError);
    expect((failure as AgentChatAiSetupRequiredError).code).toBe(
      AGENT_CHAT_AI_SETUP_REQUIRED_CODE,
    );
    expect((failure as Error).message).toBe(
      "Could not verify saved AI connections. Try again shortly.",
    );
  });

  it("reports the same thing when the status request throws", async () => {
    const failure = await gate(throws).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AgentChatAiSetupRequiredError);
    expect((failure as AgentChatAiSetupRequiredError).state).toBe(
      "unavailable",
    );
  });

  it("reports the same thing when the status answers without a chat-eligible flag", async () => {
    const failure = await gate(status({ engine: "builder" })).catch(
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(AgentChatAiSetupRequiredError);
    expect((failure as AgentChatAiSetupRequiredError).state).toBe(
      "unavailable",
    );
  });

  it("lets the turn through when the status says the engine can chat", async () => {
    await expect(
      gate(status({ engine: "builder", chatEligible: true })),
    ).resolves.toBeUndefined();
  });

  it("says setup is missing, not unavailable, when the status answers chat-eligible false", async () => {
    const failure = await gate(
      status({ engine: "builder", chatEligible: false }),
    ).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AgentChatAiSetupRequiredError);
    expect((failure as AgentChatAiSetupRequiredError).state).toBe("missing");
    expect((failure as Error).message).toBe(
      "Use Builder.io or a provider API key before chatting.",
    );
  });

  it("does not reject a dispatch with no explicit timeout before a status answer delayed 12 seconds arrives", async () => {
    vi.useFakeTimers();
    const readiness = requireAgentEngineConfiguredForDispatch({
      source: {
        fetch: answersAfter(12_000, { engine: "builder", chatEligible: true }),
      },
    });
    await vi.advanceTimersByTimeAsync(12_000);
    await expect(readiness).resolves.toBeUndefined();
  });

  it("reports unavailable when the default readiness probe does not answer", async () => {
    vi.useFakeTimers();
    const readiness = requireAgentEngineConfiguredForDispatch({
      source: { fetch: neverAnswers },
    });
    const failure = expect(readiness).rejects.toMatchObject({
      name: AgentChatAiSetupRequiredError.name,
      state: "unavailable",
    });

    await vi.advanceTimersByTimeAsync(15_000);
    await failure;
  });
});
