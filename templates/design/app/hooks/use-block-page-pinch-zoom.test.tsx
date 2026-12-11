// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { useBlockPagePinchZoom } from "./use-block-page-pinch-zoom";

function Probe() {
  useBlockPagePinchZoom();
  return null;
}

async function mount() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<Probe />);
  });
  return {
    unmount: () => act(async () => root.unmount()).then(() => host.remove()),
  };
}

const panel = () => {
  const element = document.createElement("aside");
  document.body.appendChild(element);
  return element;
};

function wheelOn(
  target: Element,
  { ctrlKey = false, metaKey = false } = {},
): WheelEvent {
  const event = new WheelEvent("wheel", {
    deltaY: -10,
    bubbles: true,
    cancelable: true,
  });
  Object.defineProperty(event, "ctrlKey", { value: ctrlKey });
  Object.defineProperty(event, "metaKey", { value: metaKey });
  target.dispatchEvent(event);
  return event;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("useBlockPagePinchZoom", () => {
  it("keeps a pinch over the editor chrome from zooming the page", async () => {
    const view = await mount();

    expect(wheelOn(panel(), { ctrlKey: true }).defaultPrevented).toBe(true);

    await view.unmount();
  });

  it("lets Cmd+scroll keep scrolling a panel during a multi-select", async () => {
    const view = await mount();

    expect(wheelOn(panel(), { metaKey: true }).defaultPrevented).toBe(false);

    await view.unmount();
  });

  it("leaves ordinary scrolling to the panel under the pointer", async () => {
    const view = await mount();

    expect(wheelOn(panel()).defaultPrevented).toBe(false);

    await view.unmount();
  });

  it("still delivers the pinch to the canvas's own handler first", async () => {
    const view = await mount();
    const canvas = panel();
    let canvasSawPinch = false;
    canvas.addEventListener("wheel", (event) => {
      canvasSawPinch = event.ctrlKey && !event.defaultPrevented;
    });

    const pinch = wheelOn(canvas, { ctrlKey: true });

    expect(canvasSawPinch).toBe(true);
    expect(pinch.defaultPrevented).toBe(true);
    await view.unmount();
  });

  it.each(["gesturestart", "gesturechange"])(
    "keeps a Safari pinch (%s) from zooming the page",
    async (type) => {
      const view = await mount();
      const gesture = new Event(type, { bubbles: true, cancelable: true });

      panel().dispatchEvent(gesture);

      expect(gesture.defaultPrevented).toBe(true);
      await view.unmount();
    },
  );

  it("hands pinch back to the browser once the editor unmounts", async () => {
    const view = await mount();
    await view.unmount();
    const gesture = new Event("gesturechange", {
      bubbles: true,
      cancelable: true,
    });
    panel().dispatchEvent(gesture);

    expect(wheelOn(panel(), { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(gesture.defaultPrevented).toBe(false);
  });
});
