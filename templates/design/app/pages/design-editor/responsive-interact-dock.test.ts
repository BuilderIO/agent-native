// @vitest-environment happy-dom
import { expect, it } from "vitest";

import {
  computeInteractBottomInset,
  findInteractDock,
  mutationsTouchInteractToolbar,
} from "./responsive-interact";

it("fits the preview above the expanded Ask Agent bar and restores the inset when it closes", () => {
  const root = document.createElement("div");
  root.innerHTML =
    "<div data-design-bottom-toolbar-dock><div><div data-design-bottom-toolbar></div></div></div>";
  document.body.appendChild(root);
  try {
    const dock = root.querySelector<HTMLElement>(
      "[data-design-bottom-toolbar-dock]",
    );
    const toolbar = root.querySelector<HTMLElement>(
      "[data-design-bottom-toolbar]",
    );
    if (!dock || !toolbar) throw new Error("missing toolbar fixture");
    const bar = document.createElement("div");
    bar.setAttribute("data-design-ask-agent-bar", "");
    dock.getBoundingClientRect = () =>
      new DOMRect(
        0,
        bar.isConnected ? 750 : 843,
        800,
        bar.isConnected ? 150 : 57,
      );
    toolbar.getBoundingClientRect = () => new DOMRect(0, 843, 800, 57);
    const inset = () =>
      computeInteractBottomInset(
        913,
        findInteractDock(root)?.getBoundingClientRect().top ?? null,
      );
    toolbar.before(bar);
    expect(
      mutationsTouchInteractToolbar([{ addedNodes: [bar], removedNodes: [] }]),
    ).toBe(true);
    expect(inset()).toBe(163);
    bar.remove();
    expect(
      mutationsTouchInteractToolbar([{ addedNodes: [], removedNodes: [bar] }]),
    ).toBe(true);
    expect(inset()).toBe(70);
    expect(findInteractDock(root)).toBe(dock);
  } finally {
    root.remove();
  }
});
