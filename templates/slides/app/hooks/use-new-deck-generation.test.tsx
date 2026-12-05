// @vitest-environment happy-dom

import {
  getAgentChatSubmitTarget,
  sendToAgentChatAndConfirm,
} from "@agent-native/core/client/agent-chat";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
} from "@testing-library/react";
import { createElement, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  NEW_DECK_GENERATION_START_TIMEOUT_MS,
  getNewDeckGenerationRecoveryState,
  shouldClearNewDeckGeneratingState,
  shouldShowNewDeckGeneratingOverlay,
} from "@/lib/generation-state";

import { CHAT_STOP_DEBOUNCE_MS } from "./use-agent-generating";
import {
  beginNewDeckGenerationSetup,
  clearNewDeckGenerationRun,
  NEW_DECK_GENERATION_SETUP_TIMEOUT_MS,
  useNewDeckGeneration,
  useNewDeckGenerationRun,
  useNewDeckGenerationSetupPending,
} from "./use-new-deck-generation";

vi.mock("@agent-native/core/client/agent-chat", () => ({
  getAgentChatSubmitTarget: vi.fn(() => null),
  sendToAgentChatAndConfirm: vi.fn(),
}));

describe("useNewDeckGeneration", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
    vi.mocked(sendToAgentChatAndConfirm).mockReset();
    vi.mocked(getAgentChatSubmitTarget).mockReset().mockReturnValue(null);
    vi.useRealTimers();
  });

  it("revives a timed-out route when its late run starts", () => {
    const initialProps = {
      deckId: "deck-a",
      isNewDeckRoute: true,
      generating: false,
      waitingOnQuestions: false,
      slideCount: 0,
    };
    const { result, rerender } = renderHook(
      (props) => useNewDeckGeneration(props),
      { initialProps },
    );

    act(() => {
      vi.advanceTimersByTime(NEW_DECK_GENERATION_START_TIMEOUT_MS);
    });
    expect(result.current.phase).toBe("abandoned");

    rerender({ ...initialProps, isNewDeckRoute: false, generating: true });
    expect(result.current.phase).toBe("started");
    expect(
      shouldClearNewDeckGeneratingState({
        generating: true,
        waitingOnQuestions: false,
        phase: result.current.phase,
      }),
    ).toBe(false);
    expect(
      shouldShowNewDeckGeneratingOverlay({
        generating: true,
        isNewDeckCreation: result.current.isNewDeckCreation,
        slideCount: 0,
        phase: result.current.phase,
      }),
    ).toBe(true);

    rerender({ ...initialProps, isNewDeckRoute: false, generating: false });
    expect(result.current.isNewDeckCreation).toBe(true);
    expect(
      getNewDeckGenerationRecoveryState({
        slideCount: 0,
        hasGenerationContext: true,
        failureCode: undefined,
        isNewDeckCreation: result.current.isNewDeckCreation,
        phase: result.current.phase,
        generating: false,
        waitingOnQuestions: false,
      }),
    ).toBe("outcome_unresolved");

    rerender({ ...initialProps, isNewDeckRoute: false, slideCount: 1 });
    expect(result.current.isNewDeckCreation).toBe(false);
    rerender({ ...initialProps, isNewDeckRoute: false, slideCount: 0 });
    expect(
      getNewDeckGenerationRecoveryState({
        slideCount: 0,
        hasGenerationContext: true,
        failureCode: undefined,
        isNewDeckCreation: result.current.isNewDeckCreation,
        phase: result.current.phase,
        generating: false,
        waitingOnQuestions: false,
      }),
    ).toBeNull();
  });

  it("does not report a failure while Home is still setting up the prompt", () => {
    const submitMessageId = "slow-setup-submit";
    const settleSetup = beginNewDeckGenerationSetup(submitMessageId);
    const { result } = renderHook(() => {
      const setupPending = useNewDeckGenerationSetupPending(submitMessageId);
      return useNewDeckGeneration({
        deckId: "deck-slow-setup",
        isNewDeckRoute: true,
        generating: false,
        waitingOnQuestions: false,
        slideCount: 0,
        setupPending,
      });
    });

    act(() => {
      vi.advanceTimersByTime(3 * 60 * 1000);
    });
    expect(result.current.phase).toBe("pending");

    act(() => settleSetup());
    act(() => {
      vi.advanceTimersByTime(NEW_DECK_GENERATION_START_TIMEOUT_MS - 1);
    });
    expect(result.current.phase).toBe("pending");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.phase).toBe("abandoned");
  });

  it("gives up on a setup that never settles", () => {
    const settleSetup = beginNewDeckGenerationSetup("hung-setup-submit");
    const { result } = renderHook(() =>
      useNewDeckGeneration({
        deckId: "deck-hung-setup",
        isNewDeckRoute: true,
        generating: false,
        waitingOnQuestions: false,
        slideCount: 0,
        setupPending: useNewDeckGenerationSetupPending("hung-setup-submit"),
      }),
    );

    act(() => {
      vi.advanceTimersByTime(NEW_DECK_GENERATION_SETUP_TIMEOUT_MS - 1);
    });
    expect(result.current.phase).toBe("pending");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.phase).toBe("abandoned");
    settleSetup();
  });

  it("tracks setup per submit and not after it settles", () => {
    const { result } = renderHook(() => ({
      first: useNewDeckGenerationSetupPending("setup-a"),
      second: useNewDeckGenerationSetupPending("setup-b"),
      none: useNewDeckGenerationSetupPending(null),
    }));
    expect(result.current).toEqual({
      first: false,
      second: false,
      none: false,
    });

    let settle = () => {};
    act(() => {
      settle = beginNewDeckGenerationSetup("setup-a");
    });
    expect(result.current).toEqual({ first: true, second: false, none: false });

    act(() => settle());
    expect(result.current.first).toBe(false);
  });

  it("resets lifecycle state on deck navigation and a new-generation route", () => {
    const { result, rerender } = renderHook(
      (props) => useNewDeckGeneration(props),
      {
        initialProps: {
          deckId: "deck-a",
          isNewDeckRoute: true,
          generating: true,
          waitingOnQuestions: false,
          slideCount: 0,
        },
      },
    );
    expect(result.current.phase).toBe("started");

    rerender({
      deckId: "deck-b",
      isNewDeckRoute: false,
      generating: false,
      waitingOnQuestions: false,
      slideCount: 0,
    });
    expect(result.current.phase).toBe("pending");
    expect(result.current.isNewDeckCreation).toBe(false);

    rerender({
      deckId: "deck-b",
      isNewDeckRoute: true,
      generating: false,
      waitingOnQuestions: false,
      slideCount: 0,
    });
    expect(result.current.phase).toBe("pending");
    expect(result.current.isNewDeckCreation).toBe(true);
  });

  it("revives only for the chat run correlated to this deck's submit", () => {
    const submitMessageId = `submit-deck-a-${Math.random()}`;
    const initialProps = {
      deckId: "deck-a",
      isNewDeckRoute: true,
      submitMessageId,
      waitingOnQuestions: false,
      slideCount: 0,
    };
    const { result } = renderHook(
      (props) => {
        const { generating } = useNewDeckGenerationRun(
          props.deckId,
          props.isNewDeckRoute,
          props.submitMessageId,
        );
        return {
          generating,
          ...useNewDeckGeneration({
            deckId: props.deckId,
            isNewDeckRoute: props.isNewDeckRoute,
            waitingOnQuestions: props.waitingOnQuestions,
            generating,
            slideCount: props.slideCount,
          }),
        };
      },
      { initialProps },
    );

    act(() => {
      vi.advanceTimersByTime(NEW_DECK_GENERATION_START_TIMEOUT_MS);
    });
    expect(result.current.phase).toBe("abandoned");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId: "other-submit", tabId: "other-tab" },
        }),
      );
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "other-tab" },
        }),
      );
    });
    expect(result.current.phase).toBe("abandoned");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "deck-tab" },
        }),
      );
    });
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "other-tab" },
        }),
      );
    });
    expect(result.current.phase).toBe("abandoned");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "deck-tab" },
        }),
      );
    });
    expect(result.current.phase).toBe("started");
    expect(result.current.generating).toBe(true);
  });

  it("keeps run ownership through the guided-question pause and answer turn", () => {
    const submitMessageId = "submit-guided-questions";
    const initialProps = {
      deckId: "deck-guided-questions",
      isNewDeckRoute: true,
      submitMessageId,
      waitingOnQuestions: false,
      slideCount: 0,
    };
    const { result, rerender } = renderHook(
      (props) => {
        const generationRun = useNewDeckGenerationRun(
          props.deckId,
          props.isNewDeckRoute,
          props.submitMessageId,
        );
        const generating = generationRun.generating;
        return {
          generating,
          questionContinuationPending:
            generationRun.questionContinuationPending,
          expectQuestionContinuation: generationRun.expectQuestionContinuation,
          ...useNewDeckGeneration({
            deckId: props.deckId,
            isNewDeckRoute: props.isNewDeckRoute,
            waitingOnQuestions:
              props.waitingOnQuestions ||
              generationRun.questionContinuationPending,
            generating,
            slideCount: props.slideCount,
          }),
        };
      },
      { initialProps },
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "guided-questions-tab" },
        }),
      );
    });
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "guided-questions-tab" },
        }),
      );
    });
    expect(result.current.phase).toBe("started");
    expect(result.current.isNewDeckCreation).toBe(true);

    rerender({ ...initialProps, waitingOnQuestions: true });
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: false, tabId: "guided-questions-tab" },
        }),
      );
      vi.advanceTimersByTime(CHAT_STOP_DEBOUNCE_MS);
    });

    expect(result.current.generating).toBe(false);
    expect(result.current.isNewDeckCreation).toBe(true);
    expect(
      shouldClearNewDeckGeneratingState({
        generating: false,
        waitingOnQuestions: true,
        phase: result.current.phase,
      }),
    ).toBe(false);

    act(() => {
      result.current.expectQuestionContinuation("answer-submit");
    });
    rerender({ ...initialProps, waitingOnQuestions: false });
    expect(result.current.questionContinuationPending).toBe(true);
    expect(
      shouldClearNewDeckGeneratingState({
        generating: false,
        waitingOnQuestions: result.current.questionContinuationPending,
        phase: result.current.phase,
      }),
    ).toBe(false);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: {
            submitMessageId: "answer-submit",
            tabId: "guided-questions-tab",
          },
        }),
      );
    });
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "guided-questions-tab" },
        }),
      );
    });
    expect(result.current.generating).toBe(true);
    expect(result.current.questionContinuationPending).toBe(false);
    expect(result.current.isNewDeckCreation).toBe(true);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: false, tabId: "guided-questions-tab" },
        }),
      );
      vi.advanceTimersByTime(CHAT_STOP_DEBOUNCE_MS);
    });
    expect(result.current.isNewDeckCreation).toBe(true);
    expect(
      shouldClearNewDeckGeneratingState({
        generating: false,
        waitingOnQuestions: false,
        phase: result.current.phase,
      }),
    ).toBe(true);

    rerender({ ...initialProps, slideCount: 1 });
    expect(result.current.isNewDeckCreation).toBe(false);
    rerender({ ...initialProps, slideCount: 0 });
    expect(result.current.isNewDeckCreation).toBe(false);
  });

  it("restores the pending generation thread after reopening without its route id", () => {
    const deckId = "deck-reopen-pending-question";
    const submitMessageId = "submit-reopen-pending-question";
    const activeRunKey = `slides:new-deck-generation-active:${deckId}`;
    const initial = renderHook(() =>
      useNewDeckGenerationRun(deckId, true, submitMessageId),
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "pending-question-thread" },
        }),
      );
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: true,
            threadId: "server-conversation-thread",
            tabId: "pending-question-thread",
          },
        }),
      );
    });
    expect(sessionStorage.getItem(activeRunKey)).toBe(
      JSON.stringify({
        submitMessageId,
        tabId: "pending-question-thread",
        conversationThreadId: "server-conversation-thread",
      }),
    );
    initial.unmount();

    const reopened = renderHook(() =>
      useNewDeckGenerationRun(deckId, false, null),
    );
    expect(reopened.result.current.submitMessageId).toBe(submitMessageId);
    expect(reopened.result.current.tabId).toBe("pending-question-thread");
    expect(reopened.result.current.conversationThreadId).toBe(
      "server-conversation-thread",
    );

    vi.mocked(sendToAgentChatAndConfirm).mockResolvedValue({
      tabId: "pending-question-thread",
      delivered: true,
    });
    act(() => {
      void reopened.result.current.submitQuestionContinuation({
        message: "Answers",
        context: "Continue the original deck generation.",
      });
    });
    expect(sendToAgentChatAndConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ targetTabId: "pending-question-thread" }),
      expect.objectContaining({ submitMessageId: expect.any(String) }),
    );
  });

  it("restores a run the chat routed before this route mounted", () => {
    vi.mocked(getAgentChatSubmitTarget).mockReturnValue({
      tabId: "late-mount-tab",
      threadId: "late-mount-thread",
    });

    const { result } = renderHook(() =>
      useNewDeckGenerationRun("deck-late-mount", true, "submit-late-mount"),
    );

    expect(result.current.tabId).toBe("late-mount-tab");
    expect(result.current.conversationThreadId).toBe("late-mount-thread");
  });

  it("does not bring back a cleared run from the chat's route history", () => {
    vi.mocked(getAgentChatSubmitTarget).mockReturnValue({
      tabId: "cleared-tab",
      threadId: "cleared-thread",
    });
    clearNewDeckGenerationRun("deck-cleared-run", "submit-cleared-run");

    const { result } = renderHook(() =>
      useNewDeckGenerationRun("deck-cleared-run", true, "submit-cleared-run"),
    );

    expect(result.current.tabId).toBeNull();
    expect(result.current.conversationThreadId).toBeNull();
  });

  it("does not let a stale route replace the deck's active run", () => {
    const activeRunKey = "slides:new-deck-generation-active:deck-newer-run";
    const activeRun = JSON.stringify({
      submitMessageId: "submit-newer-run",
      tabId: "newer-tab",
    });
    sessionStorage.setItem(activeRunKey, activeRun);
    vi.mocked(getAgentChatSubmitTarget).mockReturnValue({
      tabId: "stale-tab",
      threadId: "stale-thread",
    });

    const { result } = renderHook(() =>
      useNewDeckGenerationRun("deck-newer-run", true, "submit-stale-run"),
    );

    expect(result.current.tabId).toBeNull();
    expect(sessionStorage.getItem(activeRunKey)).toBe(activeRun);
  });

  it("reports malformed restored ownership instead of treating it as absent", () => {
    sessionStorage.setItem(
      "slides:new-deck-generation-active:deck-invalid-restoration",
      "{invalid",
    );

    expect(() =>
      renderHook(() =>
        useNewDeckGenerationRun("deck-invalid-restoration", false, null),
      ),
    ).toThrow(
      "Cannot restore Slides generation ownership for deck deck-invalid-restoration: invalid session data.",
    );
  });

  it.each(["answer", "skip"])(
    "targets the original generation tab for a guided-question %s",
    (choice) => {
      const initialProps = {
        deckId: `deck-guided-${choice}`,
        isNewDeckRoute: true,
        submitMessageId: `submit-guided-${choice}`,
      };
      const { result } = renderHook(() =>
        useNewDeckGenerationRun(
          initialProps.deckId,
          initialProps.isNewDeckRoute,
          initialProps.submitMessageId,
        ),
      );
      vi.mocked(sendToAgentChatAndConfirm).mockResolvedValue({
        tabId: "original-generation-tab",
        delivered: true,
      });

      act(() => {
        window.dispatchEvent(
          new CustomEvent("agentNative.chatSubmitTarget", {
            detail: {
              submitMessageId: initialProps.submitMessageId,
              tabId: "original-generation-tab",
            },
          }),
        );
      });
      act(() => {
        void result.current.submitQuestionContinuation({
          message: `Guided question ${choice}`,
          context: "Continue the original deck generation.",
        });
      });

      const [request, options] = vi.mocked(sendToAgentChatAndConfirm).mock
        .calls[0];
      expect(request).toMatchObject({
        message: `Guided question ${choice}`,
        context: "Continue the original deck generation.",
        chatTarget: "local",
        submit: true,
        targetTabId: "original-generation-tab",
      });
      expect(options).toMatchObject({ submitMessageId: expect.any(String) });
      const submitMessageId = options?.submitMessageId;
      expect(result.current.questionContinuationPending).toBe(true);

      act(() => {
        window.dispatchEvent(
          new CustomEvent("agentNative.chatSubmitTarget", {
            detail: {
              submitMessageId,
              tabId: "original-generation-tab",
            },
          }),
        );
        window.dispatchEvent(
          new CustomEvent("agentNative.chatRunning", {
            detail: { isRunning: true, tabId: "original-generation-tab" },
          }),
        );
      });

      expect(result.current.questionContinuationPending).toBe(false);
    },
  );

  it("matches a synchronous continuation target event before React rerenders", async () => {
    const submitMessageId = "submit-sync-continuation";
    const { result } = renderHook(() =>
      useNewDeckGenerationRun("deck-sync-continuation", true, submitMessageId),
    );
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "original-generation-tab" },
        }),
      );
    });
    vi.mocked(sendToAgentChatAndConfirm).mockImplementation(
      (request, options) => {
        window.dispatchEvent(
          new CustomEvent("agentNative.chatSubmitTarget", {
            detail: {
              submitMessageId: options?.submitMessageId,
              tabId: "original-generation-tab",
            },
          }),
        );
        window.dispatchEvent(
          new CustomEvent("agentNative.chatSubmitResult", {
            detail: {
              submitMessageId: options?.submitMessageId,
              delivered: true,
            },
          }),
        );
        return Promise.resolve({
          tabId: request.targetTabId ?? "original-generation-tab",
          delivered: true,
        });
      },
    );

    let submission!: Promise<{ delivered: boolean }>;
    act(() => {
      submission = result.current.submitQuestionContinuation({
        message: "Here are my answers.",
        context: "Continue the original run.",
      });
    });
    expect(result.current.questionContinuationPending).toBe(true);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "original-generation-tab" },
        }),
      );
    });
    expect(result.current.questionContinuationPending).toBe(false);
    await act(async () => submission);
  });

  it("catches the run's first chatRunning event dispatched synchronously with its submit target", () => {
    const submitMessageId = "submit-sync-initial-running";
    const { result } = renderHook(() =>
      useNewDeckGenerationRun(
        "deck-sync-initial-running",
        true,
        submitMessageId,
      ),
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "generation-tab" },
        }),
      );
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "generation-tab" },
        }),
      );
    });

    expect(result.current.generating).toBe(true);
  });

  it("restores a paused chat run after switching decks", async () => {
    const submitMessageId = "submit-switching-decks";
    const deckId = "deck-switching-decks";
    const storageKey = `slides:new-deck-generation:${deckId}:${submitMessageId}`;
    const activeRunStorageKey = `slides:new-deck-generation-active:${deckId}`;
    const initialProps: {
      deckId: string;
      isNewDeckRoute: boolean;
      submitMessageId: string | null;
    } = {
      deckId,
      isNewDeckRoute: true,
      submitMessageId,
    };
    const { result, rerender } = renderHook(
      (props) =>
        useNewDeckGenerationRun(
          props.deckId,
          props.isNewDeckRoute,
          props.submitMessageId,
        ),
      { initialProps },
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "generation-chat-tab" },
        }),
      );
    });
    expect(sessionStorage.getItem(storageKey)).toBe("generation-chat-tab");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "generation-chat-tab" },
        }),
      );
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: false, tabId: "generation-chat-tab" },
        }),
      );
      vi.advanceTimersByTime(CHAT_STOP_DEBOUNCE_MS);
    });
    expect(result.current.generating).toBe(false);

    rerender({
      deckId: "another-deck",
      isNewDeckRoute: false,
      submitMessageId: null,
    });
    await act(async () => Promise.resolve());
    expect(sessionStorage.getItem(storageKey)).toBe("generation-chat-tab");
    expect(sessionStorage.getItem(activeRunStorageKey)).toBe(
      JSON.stringify({ submitMessageId, tabId: "generation-chat-tab" }),
    );

    rerender({ ...initialProps, isNewDeckRoute: false, submitMessageId: null });
    expect(result.current.submitMessageId).toBe(submitMessageId);
    expect(result.current.tabId).toBe("generation-chat-tab");

    vi.mocked(sendToAgentChatAndConfirm).mockResolvedValue({
      tabId: "generation-chat-tab",
      delivered: true,
    });
    act(() => {
      void result.current.submitQuestionContinuation({
        message: "Here are the answers.",
        context: "Continue the original deck generation.",
      });
    });
    expect(sendToAgentChatAndConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ targetTabId: "generation-chat-tab" }),
      expect.objectContaining({ submitMessageId: expect.any(String) }),
    );
  });

  it("preserves a synchronously remembered run when the route unmounts", async () => {
    const submitMessageId = "submit-synchronous-route-exit";
    const deckId = "deck-synchronous-route-exit";
    const storageKey = `slides:new-deck-generation:${deckId}:${submitMessageId}`;
    const { unmount } = renderHook(() =>
      useNewDeckGenerationRun(deckId, true, submitMessageId),
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "generation-chat-tab" },
        }),
      );
      unmount();
    });
    await act(async () => Promise.resolve());

    expect(sessionStorage.getItem(storageKey)).toBe("generation-chat-tab");
  });

  it("clears pending continuation state when targeted delivery is rejected", async () => {
    const submitMessageId = "submit-rejected-continuation";
    const { result } = renderHook(() =>
      useNewDeckGenerationRun(
        "deck-rejected-continuation",
        true,
        submitMessageId,
      ),
    );
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "closed-generation-tab" },
        }),
      );
    });
    vi.mocked(sendToAgentChatAndConfirm).mockResolvedValue({
      tabId: "closed-generation-tab",
      delivered: false,
      reason: "target-tab-not-open",
    });

    let submission!: Promise<{ delivered: boolean }>;
    act(() => {
      submission = result.current.submitQuestionContinuation({
        message: "Here are my answers.",
        context: "Continue the original run.",
      });
    });
    await act(async () => submission);

    expect(result.current.questionContinuationPending).toBe(false);
  });

  it("captures the synchronous submit target in the flushSync route commit", () => {
    const deckId = "deck-sync-target";
    const submitMessageId = "submit-sync-target";
    const storageKey = `slides:new-deck-generation:${deckId}:${submitMessageId}`;
    const Route = () => {
      useNewDeckGenerationRun(deckId, true, submitMessageId);
      useLayoutEffect(() => {
        window.dispatchEvent(
          new CustomEvent("agentNative.chatSubmitTarget", {
            detail: { submitMessageId, tabId: "reused-empty-tab" },
          }),
        );
      }, []);
      return createElement("div");
    };
    const Harness = () => {
      const [onRoute, setOnRoute] = useState(false);
      const navigateAndSubmit = () => {
        flushSync(() => setOnRoute(true));
      };
      return onRoute
        ? createElement(Route)
        : createElement(
            "button",
            { onClick: navigateAndSubmit },
            "Create deck",
          );
    };

    const { getByRole } = render(createElement(Harness));
    fireEvent.click(getByRole("button", { name: "Create deck" }));

    expect(window.sessionStorage.getItem(storageKey)).toBe("reused-empty-tab");
  });

  it("retains the run mapping across a route unmount so browser-back can recover it", async () => {
    const submitMessageId = "submit-navigate-away";
    const deckId = "deck-navigate-away";
    const storageKey = `slides:new-deck-generation:${deckId}:${submitMessageId}`;
    const { unmount } = renderHook(() =>
      useNewDeckGenerationRun(deckId, true, submitMessageId),
    );
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: "still-running-tab" },
        }),
      );
    });

    unmount();
    await act(async () => Promise.resolve());

    expect(sessionStorage.getItem(storageKey)).toBe("still-running-tab");

    vi.mocked(sendToAgentChatAndConfirm).mockResolvedValue({
      tabId: "still-running-tab",
      delivered: true,
    });
    const { result } = renderHook(() =>
      useNewDeckGenerationRun(deckId, true, submitMessageId),
    );
    act(() => {
      void result.current.submitQuestionContinuation({
        message: "Here are my answers.",
        context: "Continue the original run.",
      });
    });
    const [request] = vi.mocked(sendToAgentChatAndConfirm).mock.calls.at(-1)!;
    expect(request).toMatchObject({ targetTabId: "still-running-tab" });
  });
});
