// @vitest-environment happy-dom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  useAgentEngineConfigured: () => ({ state: "configured", missing: false }),
  useRunStuckDetection: () => ({
    isStuck: false,
    runId: null,
    status: null,
    dispatchMode: null,
    heartbeatSinceMs: null,
    hasInFlightWork: null,
  }),
  useAbortRun: () => vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import {
  GENERATION_NO_PROGRESS_TIMEOUT_MS,
  useAgentGenerating,
} from "./use-agent-generating";
import { useNewDeckGenerationSignal } from "./use-new-deck-generation-signal";

type Posted = { type?: string; data?: Record<string, unknown> };
let posted: Posted[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  posted = [];
  window.sessionStorage.setItem("agent-native:host-chat", "desktop");
  vi.spyOn(window, "postMessage").mockImplementation((data: unknown) => {
    const message = data as Posted;
    posted.push(message);
    if (message.type !== "agentNative.submitChat") return;
    queueMicrotask(() =>
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitResult", {
          detail: {
            submitMessageId: message.data?.submitMessageId,
            delivered: true,
          },
        }),
      ),
    );
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("new deck generation when Agent-Native Desktop owns the chat", () => {
  it("hands the prompt to Desktop once and shows no app spinner or stall", async () => {
    const home = renderHook(() => useAgentGenerating());
    let delivered: boolean | undefined;
    await act(async () => {
      const result = await home.result.current.submitAndConfirm(
        "Pitch deck for a coffee shop",
        "Deck ID: deck-1",
        {
          newTab: true,
          reuseEmptyTab: true,
          openSidebar: true,
          generationAttemptId: "attempt-1",
          generationOutputId: "deck-1",
        },
      );
      delivered = result.delivered;
    });

    expect(delivered).toBe(true);
    const submits = posted.filter(
      (message) => message.type === "agentNative.submitChat",
    );
    expect(submits).toHaveLength(1);
    expect(submits[0]?.data).toMatchObject({
      message: "Pitch deck for a coffee shop",
      context: "Deck ID: deck-1",
      submit: true,
    });
    expect(submits[0]?.data).not.toHaveProperty("openSidebar");

    const deck = renderHook(() =>
      useNewDeckGenerationSignal({
        attemptId: "attempt-1",
        outputId: "deck-1",
        tabId: null,
        progressToken: 0,
      }),
    );
    await act(async () => {
      vi.advanceTimersByTime(GENERATION_NO_PROGRESS_TIMEOUT_MS * 2);
    });

    expect(home.result.current.generating).toBe(false);
    expect(deck.result.current.generating).toBe(false);
    expect(deck.result.current.generationStarted).toBe(false);
    expect(deck.result.current.attempt.timedOut).toBe(false);
    expect(deck.result.current.attempt.runError).toBe(false);
  });
});
