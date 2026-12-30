// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hostChat = vi.hoisted(() => ({ value: null as string | null }));
vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => hostChat.value,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/toolkit/app/chat", () => ({
  AgentToggleButton: () => (
    <button type="button" aria-label="Toggle agent" data-agent-toggle="" />
  ),
}));
vi.mock("./Sidebar", () => ({ Sidebar: () => null }));

const { MobileNav } = await import("./MobileNav");

describe("MobileNav", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    hostChat.value = null;
    act(() => root.unmount());
    container.remove();
  });

  function render(showNewChat: boolean) {
    act(() => {
      root.render(
        <MemoryRouter>
          <MobileNav showNewChat={showNewChat} />
        </MemoryRouter>,
      );
    });
  }

  it("offers no local new-chat control in the Desktop host", () => {
    hostChat.value = "desktop";
    render(true);
    expect(container.querySelector("[aria-label='chat.newChat']")).toBeNull();
  });

  it("opens the agent from the phone bar outside Ask", () => {
    render(false);
    expect(container.querySelector("[data-agent-toggle]")).not.toBeNull();
  });

  it("offers a new chat instead on Ask, where the chat is the page", () => {
    render(true);
    expect(container.querySelector("[data-agent-toggle]")).toBeNull();
    expect(
      container.querySelector('button[aria-label="chat.newChat"]'),
    ).not.toBeNull();
  });
});
