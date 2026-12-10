// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AppIcon, appIconComponent } from "./app-icon";
import { AppMark } from "./app-mark";

describe("AppIcon", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("gives Plan a colored generated accent instead of a neutral gray", () => {
    act(() => {
      root.render(<AppIcon id="plan" name="Plan" />);
    });

    const icon = container.firstElementChild as HTMLElement;
    expect(icon.style.getPropertyValue("--dispatch-app-icon-color-rgb")).toBe(
      "47 111 237",
    );
    expect(icon.style.color).toBe("rgb(var(--dispatch-app-icon-color-rgb))");
  });

  it("keeps generic custom app icons on the generated-color fallback", () => {
    act(() => {
      root.render(<AppIcon id="workspace-custom-1" name="Custom" />);
    });

    const icon = container.firstElementChild as HTMLElement;
    expect(icon.style.getPropertyValue("--dispatch-app-icon-hue")).not.toBe("");
  });

  it.each([
    ["Chat", "chat", "chat"],
    ["Docs", "content", "content"],
  ])(
    "gives a custom-id app named %s the standard visuals",
    (name, customId, standardId) => {
      expect(appIconComponent(`workspace-${customId}-1`, name)).toBe(
        appIconComponent(standardId, name),
      );

      const colorOf = (id: string) => {
        act(() => {
          root.render(<AppIcon id={id} name={name} />);
        });
        return (
          container.firstElementChild as HTMLElement
        ).style.getPropertyValue("--dispatch-app-icon-color-rgb");
      };
      expect(colorOf(`workspace-${customId}-1`)).toBe(colorOf(standardId));
      expect(colorOf(standardId)).not.toBe("");
    },
  );

  it("keeps an explicit manifest icon over the name-based standard icon", () => {
    expect(appIconComponent("custom-chat", "Chat", "filetext")).toBe(
      appIconComponent("content", "Content"),
    );
  });

  it("keeps an explicit manifest color over the name-based standard color", () => {
    act(() => {
      root.render(<AppIcon id="custom-docs" name="Docs" color="#112233" />);
    });
    const icon = container.firstElementChild as HTMLElement;
    expect(icon.style.getPropertyValue("--dispatch-app-icon-color")).toBe(
      "#112233",
    );
  });

  it("removes the colored background for monochrome rail icons", () => {
    act(() => {
      root.render(<AppIcon id="plan" name="Plan" monochrome />);
    });

    const icon = container.firstElementChild as HTMLElement;
    expect(icon.className).toContain("bg-transparent");
    expect(icon.style.cssText).not.toContain("background-color");
  });

  it("gives AppMark custom-id Chat and Docs apps their standard glyphs and colors", () => {
    act(() => {
      root.render(
        <>
          <AppMark id="workspace-chat-1" name="Chat" />
          <AppMark id="workspace-docs-1" name="Docs" />
        </>,
      );
    });

    const [chat, docs] = Array.from(
      container.querySelectorAll<HTMLElement>(".dispatch-app-mark"),
    );
    expect(chat.querySelector("svg")?.outerHTML).not.toBe(
      docs.querySelector("svg")?.outerHTML,
    );
    expect(chat.style.getPropertyValue("--dispatch-app-mark-rgb")).toBe(
      "59 130 246",
    );
    expect(docs.style.getPropertyValue("--dispatch-app-mark-rgb")).toBe(
      "16 185 129",
    );
  });
});
