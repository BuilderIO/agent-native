// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";

import { inspectorEdgeAnchor, triggerOfPopup } from "./inspector-edge-anchor";

function place(element: HTMLElement, rect: DOMRect) {
  element.getBoundingClientRect = () => rect;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("inspectorEdgeAnchor", () => {
  it("takes the inspector's left edge and the trigger's row", () => {
    const panel = document.createElement("div");
    panel.setAttribute("data-design-inspector-frame", "");
    const trigger = document.createElement("button");
    panel.append(trigger);
    document.body.append(panel);
    place(panel, new DOMRect(1200, 0, 280, 900));
    place(trigger, new DOMRect(1440, 640, 24, 24));

    const rect = inspectorEdgeAnchor(() => trigger).getBoundingClientRect();

    expect([rect.left, rect.top, rect.width, rect.height]).toEqual([
      1200, 640, 0, 24,
    ]);
  });

  it("keeps a trigger outside the inspector where it is", () => {
    const trigger = document.createElement("button");
    document.body.append(trigger);
    const own = new DOMRect(300, 200, 24, 24);
    place(trigger, own);

    expect(inspectorEdgeAnchor(() => trigger).getBoundingClientRect()).toBe(
      own,
    );
  });

  it("finds a popup's trigger by aria-controls", () => {
    const trigger = document.createElement("button");
    trigger.setAttribute("aria-controls", "popup:1");
    document.body.append(trigger);

    expect(triggerOfPopup("popup:1")).toBe(trigger);
  });
});
