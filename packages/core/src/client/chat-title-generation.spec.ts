import { afterEach, describe, expect, it, vi } from "vitest";

import {
  finishChatTitleGeneration,
  GENERATED_CHAT_TITLE_HOLD_MS,
  resetChatTitleGenerationsForTests,
  startChatTitleGeneration,
  useChatTitleGenerations,
} from "./chat-title-generation";

vi.mock("react", () => ({
  useSyncExternalStore: (
    _subscribe: unknown,
    getSnapshot: () => unknown,
  ): unknown => getSnapshot(),
}));

describe("chat title generation", () => {
  afterEach(() => {
    resetChatTitleGenerationsForTests();
    vi.useRealTimers();
  });

  it("marks a chat as naming, then holds its generated title briefly", () => {
    vi.useFakeTimers();
    startChatTitleGeneration("a");
    expect(useChatTitleGenerations().get("a")).toBeNull();

    finishChatTitleGeneration("a", "Offsite agenda");
    expect(useChatTitleGenerations().get("a")).toBe("Offsite agenda");

    vi.advanceTimersByTime(GENERATED_CHAT_TITLE_HOLD_MS - 1);
    expect(useChatTitleGenerations().get("a")).toBe("Offsite agenda");
    vi.advanceTimersByTime(1);
    expect(useChatTitleGenerations().has("a")).toBe(false);
  });

  it("forgets a chat whose title request failed", () => {
    startChatTitleGeneration("a");
    finishChatTitleGeneration("a", null);
    expect(useChatTitleGenerations().has("a")).toBe(false);
  });

  it("restarts naming over a held title, as a regenerate does", () => {
    vi.useFakeTimers();
    startChatTitleGeneration("a");
    finishChatTitleGeneration("a", "First");
    startChatTitleGeneration("a");
    vi.advanceTimersByTime(GENERATED_CHAT_TITLE_HOLD_MS);
    expect(useChatTitleGenerations().get("a")).toBeNull();
  });
});
