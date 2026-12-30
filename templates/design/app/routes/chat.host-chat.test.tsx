// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hostChat = vi.hoisted(() => ({ value: null as string | null }));

vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => hostChat.value,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/toolkit/app/chat", () => ({
  AgentChatSurface: () => <div data-testid="chat-surface" />,
}));
vi.mock("@/components/editor/DesignComposerContextProvider", () => ({
  DesignComposerContextProvider: () => null,
}));

import ChatRoute from "./chat";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  hostChat.value = null;
  await act(async () => root.unmount());
  container.remove();
});

async function renderChat() {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/chat?designId=design-one"]}>
        <Routes>
          <Route path="/chat" element={<ChatRoute />} />
          <Route path="/design/:id" element={<div data-testid="design" />} />
        </Routes>
      </MemoryRouter>,
    ),
  );
}

describe("/chat", () => {
  it("keeps the full-page chat on the standalone web app", async () => {
    await renderChat();
    expect(
      container.querySelector("[data-testid=chat-surface]"),
    ).not.toBeNull();
  });

  it("sends Desktop back to the design because Desktop owns the chat", async () => {
    hostChat.value = "desktop";
    await renderChat();
    expect(container.querySelector("[data-testid=chat-surface]")).toBeNull();
    expect(container.querySelector("[data-testid=design]")).not.toBeNull();
  });
});
