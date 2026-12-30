// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AGENT_CHAT_AI_SETUP_REQUIRED_CODE,
  AgentChatAiSetupRequiredError,
  ensureAgentEngineReadiness,
  getAgentEngineReadiness,
  getAgentEngineReadinessAnswerRevision,
  getAgentEngineReadinessStoreCountForTests,
  getAgentEngineSetupHint,
  invalidateAgentEngineReadiness,
  resetAgentEngineReadinessForTests,
  requireAgentEngineConfiguredForDispatch,
  subscribeAgentEngineReadiness,
} from "./agent-engine-readiness";
import { announceSessionInvalidated } from "./session-identity";

const status = (body: unknown) =>
  (async () =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as unknown as typeof fetch;

const response = (body: unknown, statusCode = 200) =>
  new Response(JSON.stringify(body), {
    status: statusCode,
    headers: { "content-type": "application/json" },
  });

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
afterEach(() => {
  resetAgentEngineReadinessForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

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
    await Promise.all([
      expect(readiness).rejects.toMatchObject({
        name: AgentChatAiSetupRequiredError.name,
        state: "unavailable",
      }),
      vi.advanceTimersByTimeAsync(15_000),
    ]);
  });
});

describe("setup hint memory", () => {
  it("shares same-origin hints across credential modes except omitted credentials", async () => {
    const statusUrl = `${window.location.origin}/_agent-native/agent-engine/status`;
    const fetcher = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) =>
        init?.credentials === "include"
          ? response({ chatEligible: false })
          : response("Unavailable", 503),
    );
    vi.stubGlobal("fetch", fetcher);

    const includedSource = { statusUrl, credentials: "include" as const };
    await expect(
      ensureAgentEngineReadiness({ source: includedSource }),
    ).resolves.toBe("missing");
    expect(getAgentEngineSetupHint(includedSource)).toBe(true);

    const sameOriginSource = { statusUrl };
    await expect(
      ensureAgentEngineReadiness({ source: sameOriginSource, fresh: true }),
    ).resolves.toBe("unavailable");
    expect(getAgentEngineSetupHint(sameOriginSource)).toBe(true);

    const anonymousSource = { statusUrl, credentials: "omit" as const };
    await expect(
      ensureAgentEngineReadiness({ source: anonymousSource }),
    ).resolves.toBe("unavailable");
    expect(getAgentEngineSetupHint(anonymousSource)).toBe(false);
  });

  it("gives every same-origin reader the newest answer, whichever credential mode asked", async () => {
    const statusUrl = `${window.location.origin}/_agent-native/agent-engine/status`;
    let chatEligible = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => response({ chatEligible })),
    );
    const home = { statusUrl };
    const chat = { statusUrl, credentials: "include" as const };
    await ensureAgentEngineReadiness({ source: home });
    expect(getAgentEngineSetupHint(home)).toBe(true);
    const homeListener = vi.fn();
    const unsubscribe = subscribeAgentEngineReadiness(homeListener, {
      source: home,
    });

    chatEligible = true;
    await ensureAgentEngineReadiness({ source: chat, fresh: true });
    unsubscribe();

    expect(homeListener).toHaveBeenCalled();
    expect(getAgentEngineReadiness(home)).toBe("configured");
    expect(getAgentEngineSetupHint(home)).toBe(false);
  });

  it("keeps custom transports and headers out of same-origin hint sharing", async () => {
    const statusUrl = `${window.location.origin}/_agent-native/agent-engine/status`;
    const fetcher = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) =>
        new Headers(init?.headers).has("authorization")
          ? response({ chatEligible: false })
          : response("Unavailable", 503),
    );
    vi.stubGlobal("fetch", fetcher);
    const customSource = {
      statusUrl,
      fetch: vi.fn(async () =>
        response({ chatEligible: false }),
      ) as typeof fetch,
    };
    await expect(
      ensureAgentEngineReadiness({ source: customSource }),
    ).resolves.toBe("missing");
    const defaultSource = { statusUrl };
    await expect(
      ensureAgentEngineReadiness({ source: defaultSource }),
    ).resolves.toBe("unavailable");
    expect(getAgentEngineSetupHint(defaultSource)).toBe(false);

    const headerSource = {
      statusUrl,
      headers: { Authorization: "Bearer user-a" },
    };
    await expect(
      ensureAgentEngineReadiness({ source: headerSource }),
    ).resolves.toBe("missing");
    const unscopedSource = { statusUrl };
    await expect(
      ensureAgentEngineReadiness({ source: unscopedSource }),
    ).resolves.toBe("unavailable");
    expect(getAgentEngineSetupHint(unscopedSource)).toBe(false);
  });

  it("does not share hints across origins or malformed status URLs", async () => {
    const fetcher = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) =>
        init?.credentials === "include"
          ? response({ chatEligible: false })
          : response("Unavailable", 503),
    );
    vi.stubGlobal("fetch", fetcher);

    const crossOriginUrl =
      "https://other.example.test/_agent-native/agent-engine/status";
    const crossOriginIncluded = {
      statusUrl: crossOriginUrl,
      credentials: "include" as const,
    };
    await expect(
      ensureAgentEngineReadiness({ source: crossOriginIncluded }),
    ).resolves.toBe("missing");
    const crossOriginDefault = { statusUrl: crossOriginUrl };
    await expect(
      ensureAgentEngineReadiness({ source: crossOriginDefault }),
    ).resolves.toBe("unavailable");
    expect(getAgentEngineSetupHint(crossOriginDefault)).toBe(false);

    const malformedIncluded = {
      statusUrl: "http://[",
      credentials: "include" as const,
    };
    await expect(
      ensureAgentEngineReadiness({ source: malformedIncluded }),
    ).resolves.toBe("missing");
    const malformedDefault = { statusUrl: "http://[" };
    await expect(
      ensureAgentEngineReadiness({ source: malformedDefault }),
    ).resolves.toBe("unavailable");
    expect(getAgentEngineSetupHint(malformedDefault)).toBe(false);
  });

  it("publishes repeated authoritative answers and advances their revision", async () => {
    const source = {
      statusUrl: `${window.location.origin}/_agent-native/agent-engine/status`,
      fetch: vi.fn(async () =>
        response({ chatEligible: true }),
      ) as typeof fetch,
    };
    const listener = vi.fn();
    const unsubscribe = subscribeAgentEngineReadiness(listener, { source });
    try {
      await expect(ensureAgentEngineReadiness({ source })).resolves.toBe(
        "configured",
      );
      const firstRevision = getAgentEngineReadinessAnswerRevision(source);
      invalidateAgentEngineReadiness(source);
      await expect(ensureAgentEngineReadiness({ source })).resolves.toBe(
        "configured",
      );
      expect(getAgentEngineReadinessAnswerRevision(source)).toBe(
        firstRevision + 1,
      );
      expect(listener).toHaveBeenCalledTimes(2);
    } finally {
      unsubscribe();
    }
  });

  it("clears remembered hints and publishes unknown on session invalidation", async () => {
    const source = {
      statusUrl: `${window.location.origin}/_agent-native/agent-engine/status`,
      fetch: vi.fn(async () =>
        response({ chatEligible: false }),
      ) as typeof fetch,
    };
    const listener = vi.fn();
    const unsubscribe = subscribeAgentEngineReadiness(listener, { source });
    try {
      await expect(ensureAgentEngineReadiness({ source })).resolves.toBe(
        "missing",
      );
      const revision = getAgentEngineReadinessAnswerRevision(source);
      announceSessionInvalidated();
      expect(getAgentEngineReadiness(source)).toBe("unknown");
      expect(getAgentEngineSetupHint(source)).toBe(false);
      expect(getAgentEngineReadinessAnswerRevision(source)).toBe(revision + 1);
      expect(listener).toHaveBeenLastCalledWith();
    } finally {
      unsubscribe();
    }
  });

  it("bounds remembered setup hints and evicts the oldest answer", async () => {
    let firstUnavailable = false;
    const sources = Array.from({ length: 129 }, (_, index) => ({
      statusUrl: `${window.location.origin}/_agent-native/agent-engine/status/${index}`,
      fetch: vi.fn(async () =>
        index === 0 && firstUnavailable
          ? response("Unavailable", 503)
          : response({ chatEligible: false }),
      ) as typeof fetch,
    }));

    for (const source of sources.slice(0, 128)) {
      await ensureAgentEngineReadiness({ source });
    }
    firstUnavailable = true;
    invalidateAgentEngineReadiness(sources[0]);
    await expect(
      ensureAgentEngineReadiness({ source: sources[0] }),
    ).resolves.toBe("unavailable");
    expect(getAgentEngineSetupHint(sources[0])).toBe(true);

    await expect(
      ensureAgentEngineReadiness({ source: sources[128] }),
    ).resolves.toBe("missing");
    expect(getAgentEngineReadinessStoreCountForTests()).toBe(128);
    invalidateAgentEngineReadiness(sources[0]);
    await expect(
      ensureAgentEngineReadiness({ source: sources[0] }),
    ).resolves.toBe("unavailable");
    expect(getAgentEngineSetupHint(sources[0])).toBe(false);
  });
});
