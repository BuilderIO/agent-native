// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const threadsState = vi.hoisted(() => ({
  threads: [{ id: "thread-1", title: "What's on the cal for today" }],
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: { name?: string }) =>
    values?.name ? `${key}:${values.name}` : key,
}));

vi.mock("@agent-native/core/client/agent-chat", () => ({
  useChatThreads: () => ({ threads: threadsState.threads }),
}));

const sidebarState = vi.hoisted(() => ({
  chat: null as { title: string; naming: boolean } | null,
}));
vi.mock("./use-sidebar-chats", () => ({
  useSidebarChat: () => sidebarState.chat,
}));

import { AppPaneHeader } from "./app-pane-header";
import {
  APP_PANE_WIDTH_MIN,
  CHAT_COLUMN_WIDTH_MIN,
  clampChatColumnWidth,
} from "./chat-column-width";
import { ChatHeader } from "./chat-header";

const calendar = { id: "calendar", name: "Calendar" };

describe("app pane chrome", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    sidebarState.chat = null;
  });

  const button = (label: string) =>
    container.querySelector<HTMLButtonElement>(`button[aria-label='${label}']`);

  it("names the app and closes it, with a Chat chip only while the chat is hidden", async () => {
    const onClose = vi.fn();
    const onOpenChat = vi.fn();
    const render = (chatHidden: boolean) =>
      root.render(
        <AppPaneHeader
          app={calendar}
          href="/calendar"
          chatHidden={chatHidden}
          onOpenChat={onOpenChat}
          onClose={onClose}
        />,
      );

    await act(async () => render(false));
    expect(container.textContent).toContain("Calendar");
    expect(button("mvpHome.openChat")).toBeNull();
    expect(button("mvpHome.more")).not.toBeNull();
    await act(async () => button("mvpHome.closeApp:Calendar")?.click());
    expect(onClose).toHaveBeenCalledOnce();

    await act(async () => render(true));
    await act(async () => button("mvpHome.openChat")?.click());
    expect(onOpenChat).toHaveBeenCalledOnce();
  });

  it.each([
    ["mail-2", "Mailalpha"],
    ["design", "Mail"],
    ["clips", "Mail"],
  ])("labels the %s pane header unless the app is beta", async (id, title) => {
    await act(async () =>
      root.render(
        <AppPaneHeader
          app={{ id, name: "Mail" }}
          href={null}
          chatHidden={false}
          onOpenChat={vi.fn()}
          onClose={vi.fn()}
        />,
      ),
    );
    expect(
      container.querySelector("[data-dispatch-app-pane-header]")?.textContent,
    ).toBe(title);
  });

  it("leaves More out when the app has nowhere to open on its own", async () => {
    await act(async () =>
      root.render(
        <AppPaneHeader
          app={calendar}
          href={null}
          chatHidden={false}
          onOpenChat={vi.fn()}
          onClose={vi.fn()}
        />,
      ),
    );
    expect(button("mvpHome.more")).toBeNull();
  });

  it("offers Close chat beside an open app, else the app to reopen", async () => {
    const onCloseChat = vi.fn();
    const onReopenApp = vi.fn();
    const render = (paneOpen: boolean) =>
      root.render(
        <ChatHeader
          threadId="thread-1"
          paneOpen={paneOpen}
          paneApp={paneOpen ? calendar : null}
          onCloseChat={onCloseChat}
          onNewChat={vi.fn()}
          reopenApp={calendar}
          onReopenApp={onReopenApp}
          onOpenSidebar={vi.fn()}
        />,
      );

    await act(async () => render(true));
    expect(container.textContent).toContain("What's on the cal for today");
    expect(button("mvpHome.openApp:Calendar")).toBeNull();
    await act(async () => button("mvpHome.closeChat")?.click());
    expect(onCloseChat).toHaveBeenCalledOnce();

    await act(async () => render(false));
    expect(button("mvpHome.closeChat")).toBeNull();
    await act(async () => button("mvpHome.openApp:Calendar")?.click());
    expect(onReopenApp).toHaveBeenCalledWith(calendar);
  });

  it("titles a chat that has not started New chat", async () => {
    await act(async () =>
      root.render(
        <ChatHeader
          threadId={null}
          paneOpen={false}
          paneApp={null}
          onCloseChat={vi.fn()}
          onNewChat={vi.fn()}
          reopenApp={null}
          onReopenApp={vi.fn()}
          onOpenSidebar={vi.fn()}
        />,
      ),
    );
    expect(container.textContent).toContain("mvpHome.newChat");
    expect(button("mvpHome.newChat")).toBeNull();
  });

  it("starts a new chat with the open app, or a plain one, just before Close chat", async () => {
    const onNewChat = vi.fn();
    const render = (paneApp: typeof calendar | null) =>
      root.render(
        <ChatHeader
          threadId="thread-1"
          paneOpen={paneApp !== null}
          paneApp={paneApp}
          onCloseChat={vi.fn()}
          onNewChat={onNewChat}
          reopenApp={calendar}
          onReopenApp={vi.fn()}
          onOpenSidebar={vi.fn()}
        />,
      );

    await act(async () => render(calendar));
    const withApp = button("mvpHome.newChatWithApp:Calendar");
    expect(withApp?.nextElementSibling?.getAttribute("aria-label")).toBe(
      "mvpHome.closeChat",
    );
    await act(async () => withApp?.click());
    expect(onNewChat).toHaveBeenCalledOnce();

    await act(async () => render(null));
    expect(button("mvpHome.newChatWithApp:Calendar")).toBeNull();
    const plain = button("mvpHome.newChat");
    expect(plain?.nextElementSibling?.getAttribute("aria-label")).toBe(
      "mvpHome.openApp:Calendar",
    );
    await act(async () => plain?.click());
    expect(onNewChat).toHaveBeenCalledTimes(2);
  });

  it("reads New chat while the chat is being named, then fades its title in", async () => {
    vi.useFakeTimers();
    const render = () =>
      root.render(
        <ChatHeader
          threadId="thread-1"
          paneOpen={false}
          paneApp={null}
          onCloseChat={vi.fn()}
          onNewChat={vi.fn()}
          reopenApp={null}
          onReopenApp={vi.fn()}
          onOpenSidebar={vi.fn()}
        />,
      );
    const title = () => container.querySelector(".dispatch-chat-header__title");

    sidebarState.chat = { title: "Plan the offsite", naming: true };
    await act(async () => render());
    expect(title()?.textContent).toBe("mvpHome.newChat");
    expect(title()?.hasAttribute("data-chat-title-naming")).toBe(true);

    sidebarState.chat = { title: "Offsite agenda", naming: false };
    await act(async () => render());
    expect(title()?.textContent).toBe("Offsite agenda");
    expect(title()?.hasAttribute("data-chat-title-naming")).toBe(false);
    expect(title()?.hasAttribute("data-chat-title-named")).toBe(true);

    await act(async () => vi.advanceTimersByTime(700));
    expect(title()?.hasAttribute("data-chat-title-named")).toBe(false);
  });
});

describe("clampChatColumnWidth", () => {
  it("keeps the chat and the pane above their minimum widths", () => {
    expect(clampChatColumnWidth(400, 1200)).toBe(400);
    expect(clampChatColumnWidth(100, 1200)).toBe(CHAT_COLUMN_WIDTH_MIN);
    expect(clampChatColumnWidth(1100, 1200)).toBe(1200 - APP_PANE_WIDTH_MIN);
    expect(clampChatColumnWidth(500, 500)).toBe(CHAT_COLUMN_WIDTH_MIN);
  });
});
