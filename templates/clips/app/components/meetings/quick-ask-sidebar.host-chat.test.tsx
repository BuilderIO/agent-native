// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  hostChat: null as string | null,
  sendToAgentChat: vi.fn(),
}));

vi.mock("@agent-native/core/client/agent-chat", () => ({
  sendToAgentChat: mocks.sendToAgentChat,
  useAgentEngineConfigured: vi.fn(),
  useChatModels: vi.fn(),
}));
vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => mocks.hostChat,
}));

import { QuickAskSidebar } from "./quick-ask-sidebar";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.hostChat = "desktop";
  mocks.sendToAgentChat.mockClear();
  window.history.replaceState(
    window.history.state,
    "",
    "/meetings/meeting-1?ask=Summarize%20this%20meeting&chat=1&tab=notes",
  );
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  mocks.hostChat = null;
  await act(async () => root.unmount());
  container.remove();
  window.history.replaceState(window.history.state, "", "/");
});

describe("QuickAskSidebar in the Desktop host", () => {
  it("forwards an incoming ask with meeting context without rendering a local panel", async () => {
    await act(async () =>
      root.render(
        <QuickAskSidebar
          meetingId="meeting-1"
          meetingTitle="Weekly review"
          segments={[{ startMs: 100, text: "Progress is on track." }]}
        />,
      ),
    );

    expect(mocks.sendToAgentChat).toHaveBeenCalledWith({
      message: "Summarize this meeting",
      context: JSON.stringify({
        meetingId: "meeting-1",
        meetingTitle: "Weekly review",
        transcript: [{ startMs: 100, text: "Progress is on track." }],
      }),
      submit: true,
      openSidebar: false,
      background: false,
    });
    expect(container.textContent).toBe("");
    expect(window.location.search).toBe("?tab=notes");
  });
});
