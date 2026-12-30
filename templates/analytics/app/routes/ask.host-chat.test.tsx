// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hostChat = vi.hoisted(() => ({ value: null as string | null }));

vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => hostChat.value,
}));
vi.mock("@/pages/Ask", () => ({
  default: () => <div data-testid="ask-chat" />,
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
  await act(async () => root.unmount());
  container.remove();
});

async function renderAsk() {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/ask"]}>
        <Routes>
          <Route path="/ask" element={<AskRoute />} />
          <Route
            path="/dashboards"
            element={<div data-testid="dashboards" />}
          />
        </Routes>
      </MemoryRouter>,
    ),
  );
}

describe("/ask", () => {
  it("keeps the in-app chat on the standalone web app", async () => {
    await renderAsk();
    expect(container.querySelector("[data-testid=ask-chat]")).not.toBeNull();
  });

  it("sends Desktop to dashboards because Desktop owns the chat", async () => {
    hostChat.value = "desktop";
    await renderAsk();
    expect(container.querySelector("[data-testid=ask-chat]")).toBeNull();
    expect(container.querySelector("[data-testid=dashboards]")).not.toBeNull();
  });
});
