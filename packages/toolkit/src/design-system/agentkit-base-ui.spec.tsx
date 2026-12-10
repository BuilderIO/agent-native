// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToolkitProvider } from "../provider.js";
import {
  ActionButton,
  IconButton as AgentKitIconButton,
  Menu,
  TextField,
  Tooltip as AgentKitTooltip,
} from "./agentkit-base-ui.js";
import { IconButton, Tooltip } from "./components.js";
import { defineDesignSystem } from "./definition.js";

describe("agentKit controls opt-in", () => {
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

  function render(designSystem?: ReturnType<typeof defineDesignSystem>) {
    const content = (
      <Tooltip
        content="Copy"
        trigger={
          <IconButton label="Copy" icon={<svg />} onPress={() => undefined} />
        }
      />
    );
    act(() =>
      root.render(
        designSystem ? (
          <ToolkitProvider designSystem={designSystem}>
            {content}
          </ToolkitProvider>
        ) : (
          content
        ),
      ),
    );
    return container.querySelector("button");
  }

  it("keeps the legacy icon button by default", () => {
    const button = render();
    expect(button?.className).not.toContain("icon-button");
    expect(button?.getAttribute("aria-label")).toBe("Copy");
  });

  it("draws the Base UI icon button with the same name and press", () => {
    const button = render(
      defineDesignSystem({ agentKit: { controls: "base-ui" } }),
    );
    expect(button?.className).toContain("icon-button");
    expect(button?.getAttribute("aria-label")).toBe("Copy");
    expect(button?.getAttribute("type")).toBe("button");
  });

  it("draws AgentKit controls without a provider and forwards actions", () => {
    const onPress = vi.fn();
    act(() =>
      root.render(
        <>
          <ActionButton onPress={onPress}>Continue</ActionButton>
          <AgentKitTooltip
            content="Copy"
            trigger={<AgentKitIconButton label="Copy" icon={<svg />} />}
          />
          <TextField id="url" label="URL" value="" onChange={() => {}} />
        </>,
      ),
    );
    const button = container.querySelector<HTMLButtonElement>("button.button");
    expect(button?.textContent).toBe("Continue");
    expect(
      container.querySelector('.icon-button[aria-label="Copy"]'),
    ).not.toBeNull();
    const input = container.querySelector<HTMLInputElement>(
      '.field .input input[id="url"]',
    );
    expect(input?.labels?.[0]?.textContent).toBe("URL");
    act(() => button?.click());
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("draws and executes an AgentKit Base UI menu action without a provider", async () => {
    const onAction = vi.fn();
    await act(async () =>
      root.render(
        <Menu
          defaultOpen
          trigger={<AgentKitIconButton label="Choices" icon={<svg />} />}
          items={[{ id: "once", label: "Allow once" }]}
          onAction={onAction}
        />,
      ),
    );
    const item = document.querySelector<HTMLElement>(
      '.menu-popup .menu-item[role="menuitem"]',
    );
    expect(item?.textContent).toBe("Allow once");
    await act(async () => item?.click());
    expect(onAction).toHaveBeenCalledExactlyOnceWith("once");
  });

  it("preserves a configured AgentKit action override", () => {
    const designSystem = defineDesignSystem({
      components: {
        ActionButton: ({ children }) => (
          <button type="button" data-custom-action="">
            {children}
          </button>
        ),
      },
    });
    act(() =>
      root.render(
        <ToolkitProvider designSystem={designSystem}>
          <ActionButton>Continue</ActionButton>
        </ToolkitProvider>,
      ),
    );
    expect(container.querySelector("[data-custom-action]")?.textContent).toBe(
      "Continue",
    );
  });
});
