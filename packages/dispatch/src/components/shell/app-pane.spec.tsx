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
          onCloseChat={onCloseChat}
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
          onCloseChat={vi.fn()}
          reopenApp={null}
          onReopenApp={vi.fn()}
          onOpenSidebar={vi.fn()}
        />,
      ),
    );
    expect(container.textContent).toContain("mvpHome.newChat");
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
