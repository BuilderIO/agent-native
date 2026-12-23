// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { chatSurfaceMock, hostChat } = vi.hoisted(() => ({
  chatSurfaceMock: vi.fn(),
  hostChat: { value: null as string | null },
}));

vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => hostChat.value,
}));
vi.mock("@agent-native/core/client/agent-chat", () => ({
  markAgentChatHomeHandoff: vi.fn(),
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  getBrowserTabId: () => "design-test",
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/toolkit/app/chat", () => ({
  AgentChatSurface: (props: Record<string, unknown>) => {
    chatSurfaceMock(props);
    return <p>local chat</p>;
  },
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
  chatSurfaceMock.mockClear();
  await act(async () => root.unmount());
  container.remove();
});

async function renderRoute() {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/chat?designId=design-1"]}>
        <Routes>
          <Route path="/chat" element={<ChatRoute />} />
          <Route path="/design/:id" element={<p>design</p>} />
        </Routes>
      </MemoryRouter>,
    ),
  );
  return container.textContent;
}

describe("Design chat route", () => {
  it("renders the local chat outside a host", async () => {
    expect(await renderRoute()).toBe("local chat");
  });

  it("sends the Desktop host back to the app instead of rendering a local chat", async () => {
    hostChat.value = "desktop";

    expect(await renderRoute()).toBe("design");
    expect(chatSurfaceMock).not.toHaveBeenCalled();
  });
});
