import { beforeEach, describe, expect, it, vi } from "vitest";

import { runAskAgentSubmit } from "./ask-agent-submit";

const send = vi.hoisted(() => vi.fn());

vi.mock("@/lib/agent-chat", () => ({
  sendToDesignAgentChatAndConfirm: send,
}));
vi.mock("@agent-native/core/client/agent-chat", () => ({
  generateTabId: () => "tab-1",
  listAgentChatContext: () => [
    { key: "design:selected-element", title: "Hero title", context: "x" },
  ],
  formatAgentChatContextItemsForPrompt: (items: Array<{ title: string }>) =>
    items.map((item) => `## ${item.title}`).join("\n"),
}));

const args = {
  designId: "design-1",
  designTitle: "Landing",
  activeFile: { id: "screen-1", filename: "index.html" } as never,
  layers: [
    { layerId: "a", fileId: "screen-1", name: "Hero title" },
    { layerId: "b", fileId: "screen-1", name: "Hero subtitle" },
  ],
};

beforeEach(() => {
  send.mockReset();
  send.mockResolvedValue({ tabId: "tab-1", delivered: true });
});

describe("runAskAgentSubmit", () => {
  it("submits to a new chat tab without opening the sidebar, with the selection as context", async () => {
    const submission = runAskAgentSubmit(args, "  Fix the hierarchy  ");

    expect(send).toHaveBeenCalledTimes(1);
    const [message, options] = send.mock.calls[0] ?? [];
    expect(message).toMatchObject({
      message: "Fix the hierarchy",
      submit: true,
      newTab: true,
      openSidebar: false,
      tabId: "tab-1",
    });
    expect(message.context).toContain('design id "design-1"');
    expect(message.context).toContain(
      '- Hero title (layer id: "a", screen id: "screen-1")',
    );
    expect(message.context).toContain("## Hero title");
    expect(options.submitMessageId).toMatch(/^ask-agent-/);
    expect(submission?.submitMessageId).toBe(options.submitMessageId);
    expect(submission?.tabId).toBe("tab-1");
    await expect(submission?.delivery).resolves.toMatchObject({
      delivered: true,
    });
  });

  it("labels image submissions as Create image, each in its own new tab", () => {
    runAskAgentSubmit(args, "A fox", {
      model: "nano-banana-2-1",
      aspectRatio: "1:1",
    });
    const [message] = send.mock.calls[0] ?? [];
    // oracle-change: image requests now name the Create image bar, not Ask agent.
    expect(message.context).toContain("Create image bar");
    expect(message).toMatchObject({ newTab: true, openSidebar: false });
  });

  it("gives each prompt its own submit id", () => {
    const first = runAskAgentSubmit(args, "One");
    const second = runAskAgentSubmit(args, "Two");
    expect(first?.submitMessageId).not.toBe(second?.submitMessageId);
  });

  it("sends nothing for an empty prompt", () => {
    expect(runAskAgentSubmit(args, "   ")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
