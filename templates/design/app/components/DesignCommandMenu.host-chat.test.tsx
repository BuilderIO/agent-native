// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignCommandMenu, DesignMenuContext } from "./DesignCommandMenu";

const hostChat = vi.hoisted(() => ({ value: null as string | null }));

vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => hostChat.value,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/toolkit/app/shared", () => {
  const CommandMenu = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  );
  CommandMenu.Group = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  );
  CommandMenu.Item = ({ children }: { children: ReactNode }) => (
    <div data-test-command-item>{children}</div>
  );
  CommandMenu.Shortcut = ({ children }: { children: ReactNode }) => (
    <kbd>{children}</kbd>
  );
  return { CommandMenu, focusAgentChat: vi.fn() };
});
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));
vi.mock("@/components/design/editor/AskAgentBar", () => ({
  requestAskAgentBar: vi.fn(),
}));
vi.mock("../../CHANGELOG.md?raw", () => ({ default: "" }));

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

async function commandLabels(editor: boolean) {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/design/design-one"]}>
        <DesignMenuContext.Provider
          value={{ open: true, onOpenChange: () => {} }}
        >
          {editor ? (
            <DesignCommandMenu editorCommands={() => null} />
          ) : (
            <DesignCommandMenu />
          )}
        </DesignMenuContext.Provider>
      </MemoryRouter>,
    ),
  );
  return [...container.querySelectorAll("[data-test-command-item]")].map(
    (item) => item.textContent,
  );
}

describe("Design command menu agent entries", () => {
  it("offers Ask Agent and image generation in a standalone browser", async () => {
    expect(await commandLabels(true)).toEqual([
      "designEditor.imageBar.tool",
      "designEditor.askAgent/",
    ]);
    expect(await commandLabels(false)).toContain("designEditor.askAgent");
  });

  it("leaves out every agent entry when a host chat owns the pane", async () => {
    hostChat.value = "desktop";
    expect(await commandLabels(true)).toEqual([]);
    const labels = await commandLabels(false);
    expect(labels).not.toContain("designEditor.askAgent");
    expect(labels).toContain("settings.openAgentSettings");
  });
});
