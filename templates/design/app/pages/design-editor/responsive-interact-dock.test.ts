// @vitest-environment happy-dom
import { expect, it } from "vitest";

import {
  computeInteractZoomToFit,
  measureInteractLayout,
  mutationsTouchInteractToolbar,
} from "./responsive-interact";

it.each([
  [1280, 720],
  [390, 844],
  [1456, 410],
])(
  "reserves the growing Ask Agent dock without refitting a %ix%i preview",
  (width, height) => {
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
      Object.defineProperties(root, {
        clientHeight: { value: height },
        clientWidth: { value: width },
      });
      root.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
      const rowTop = height - 70;
      let barHeight = 78;
      dock.getBoundingClientRect = () => {
        const extra = bar.isConnected ? barHeight + 8 : 0;
        return new DOMRect(0, rowTop - extra, width, 54 + extra);
      };
      toolbar.getBoundingClientRect = () => new DOMRect(0, rowTop, width, 54);
      const measure = () => measureInteractLayout(root, root);
      const zoom = (layout: ReturnType<typeof measure>) =>
        computeInteractZoomToFit({
          availableWidth: layout.width,
          availableHeight: layout.height,
          deviceWidth: 390,
          deviceHeight: 844,
        });
      const closed = measure();
      expect(closed).toEqual({
        width: width - 48,
        height: height - 118,
        inset: 70,
      });
      toolbar.before(bar);
      expect(
        mutationsTouchInteractToolbar([
          { addedNodes: [bar], removedNodes: [] },
        ]),
      ).toBe(true);
      for (barHeight of [78, 120, 162]) {
        const open = measure();
        expect(open).toEqual({ ...closed, inset: 70 + 8 + barHeight });
        expect(zoom(open)).toBe(zoom(closed));
        expect(height - open.inset).toBe(dock.getBoundingClientRect().top);
      }
      bar.remove();
      expect(
        mutationsTouchInteractToolbar([
          { addedNodes: [], removedNodes: [bar] },
        ]),
      ).toBe(true);
      expect(measure()).toEqual(closed);
    } finally {
      root.remove();
    }
  },
);
