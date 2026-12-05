// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToolkitProvider } from "../provider.js";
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
});
