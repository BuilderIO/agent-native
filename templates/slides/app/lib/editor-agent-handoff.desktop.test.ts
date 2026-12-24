// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  window.sessionStorage.clear();
  document.documentElement.setAttribute(
    "data-agent-native-host-chat",
    "desktop",
  );
});

afterEach(() => {
  document.documentElement.removeAttribute("data-agent-native-host-chat");
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("deck refine prompt in the Desktop host", () => {
  it("submits the deck prompt and context to the host chat without opening a local panel", async () => {
    const events: string[] = [];
    const realDispatch = window.dispatchEvent.bind(window);
    vi.spyOn(window, "dispatchEvent").mockImplementation((event: Event) => {
      events.push(event.type);
      return realDispatch(event);
    });
    const posts: Array<Record<string, unknown>> = [];
    vi.spyOn(window, "postMessage").mockImplementation((message: unknown) => {
      const envelope = message as {
        type?: string;
        data?: Record<string, unknown>;
      };
      if (envelope.type === "agentNative.submitChat" && envelope.data) {
        posts.push(envelope.data);
      }
    });

    const { buildDeckRefinePrompt, sendEditorPromptToAgent } =
      await import("./editor-agent-handoff");
    sendEditorPromptToAgent(
      buildDeckRefinePrompt({
        deckId: "deck-1",
        title: "Quarterly review",
        slideCount: 7,
      }),
    );
    await Promise.resolve();

    expect(posts).toHaveLength(1);
    const post = posts.at(0);
    if (!post) throw new Error("expected one submitted chat post");
    expect(post).toMatchObject({
      message: expect.stringContaining("Refine this deck"),
      submit: true,
      context: expect.stringContaining("Deck ID: deck-1"),
    });
    expect(post.context).toEqual(
      expect.stringContaining("Deck title: Quarterly review"),
    );
    expect(post.context).toEqual(expect.stringContaining("Slide count: 7"));
    expect(events).not.toContain("agent-panel:open");
  });
});
