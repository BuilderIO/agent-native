import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import { useSidebarChats, type SidebarChats } from "./use-sidebar-chats";

const navigate = vi.fn();
vi.mock("react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@agent-native/core/client/i18n", () => ({ useT: () => String }));
vi.mock("@agent-native/core/client/agent-chat", () => ({
  useChatThreads: () => ({
    switchThread: vi.fn(),
    createThread: () => "draft",
  }),
  useChatTitleGenerations: () => new Map(),
  useAgentChatRunningThreads: () => ({ runningThreadIds: new Set() }),
  navigateWithAgentChatViewTransition: (go: typeof navigate, to: string) =>
    go(to),
}));
vi.mock("@agent-native/toolkit/app/chat/ownership-history", () => ({
  ownDraftRows: () => [],
  useOwnershipChatHistory: () => ({ sections: [], listProps: {} }),
}));

afterEach(() => vi.unstubAllGlobals());

it("uses the route for saved chats and an explicit open only for new drafts", async () => {
  let chats!: SidebarChats;
  function Sidebar() {
    chats = useSidebarChats({
      routeThreadId: "previous",
      onNewChatRoute: false,
      navTarget: (path) => path,
      includeExternal: false,
    });
    return null;
  }
  renderToStaticMarkup(createElement(Sidebar));
  const events = new EventTarget();
  const open = vi.fn();
  events.addEventListener("agent-chat:open-thread", open);
  vi.stubGlobal(
    "window",
    Object.assign(events, {
      requestAnimationFrame: (callback: FrameRequestCallback) => callback(0),
    }),
  );
  chats.open("saved");
  expect(navigate).toHaveBeenCalledWith("/chat/saved");
  expect(open).not.toHaveBeenCalled();

  await chats.newChat();
  expect(navigate).toHaveBeenLastCalledWith("/chat");
  expect(open).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ detail: { threadId: "draft", newThread: true } }),
  );
});
