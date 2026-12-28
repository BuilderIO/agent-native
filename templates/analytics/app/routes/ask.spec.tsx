// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { askPageMock, hostChat } = vi.hoisted(() => ({
  askPageMock: vi.fn(),
  hostChat: { value: null as string | null },
}));

vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => hostChat.value,
}));
vi.mock("@agent-native/toolkit/app/chat", () => ({
  AgentChatHome: () => <p>agent chat home</p>,
}));
vi.mock("@/pages/Ask", () => ({
  default: (props: Record<string, unknown>) => {
    askPageMock(props);
    return <p>ask page</p>;
  },
}));

import AskRoute from "./ask";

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
  askPageMock.mockClear();
  await act(async () => root.unmount());
  container.remove();
});

async function renderRoute() {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/ask"]}>
        <Routes>
          <Route path="/ask" element={<AskRoute />} />
          <Route path="/dashboards" element={<p>dashboards</p>} />
        </Routes>
      </MemoryRouter>,
    ),
  );
  return container.textContent;
}

describe("Ask route", () => {
  it("renders the Ask page in browser mode", async () => {
    expect(await renderRoute()).toBe("ask page");
    expect(askPageMock).toHaveBeenCalledWith({ threadId: null });
  });

  it("redirects the Desktop host to /dashboards without rendering Ask", async () => {
    hostChat.value = "desktop";

    expect(await renderRoute()).toBe("dashboards");
    expect(askPageMock).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("agent chat home");
  });
});
