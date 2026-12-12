// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MultiScreenCanvas } from "./MultiScreenCanvas";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

describe("MultiScreenCanvas keyboard nudge", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it("moves by the configured amount even when alignment snapping is nearby", async () => {
    let committedX: number | undefined;
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            { id: "anchor", filename: "anchor.html", content: "" },
            { id: "selected", filename: "selected.html", content: "" },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: {
              anchor: { x: 0, y: 0, width: 100, height: 100 },
              selected: { x: 100, y: 0, width: 100, height: 100 },
            },
            onGeometryCommit: (_before, after) => {
              committedX = after.selected?.x;
            },
          }}
          selection={{ selectedScreenIds: ["selected"] }}
          onPick={() => {}}
        />,
      );
    });

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(committedX).toBe(101);
  });

  async function renderSelectedScreen() {
    const onGeometryCommit = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[{ id: "selected", filename: "selected.html", content: "" }]}
          zoom={100}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: {
              selected: { x: 0, y: 0, width: 100, height: 100 },
            },
            onGeometryCommit,
          }}
          selection={{ selectedScreenIds: ["selected"] }}
          onPick={() => {}}
        />,
      );
    });
    return onGeometryCommit;
  }

  async function press(target: EventTarget) {
    await act(async () => {
      target.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
  }

  it.each([
    ["a panel resize handle", { role: "separator" }],
    ["a review comment target", { "data-review-click-plane": "" }],
    ["a collapsed layer row", { role: "treeitem", "aria-expanded": "false" }],
  ])("leaves the arrow key to %s", async (_name, attributes) => {
    const onGeometryCommit = await renderSelectedScreen();
    const control = document.createElement("div");
    for (const [name, value] of Object.entries(attributes)) {
      control.setAttribute(name, value);
    }
    container.append(control);

    await press(control);

    expect(onGeometryCommit).not.toHaveBeenCalled();
  });

  it("does not save a half-finished drag when an arrow key is pressed", async () => {
    const onGeometryCommit = await renderSelectedScreen();
    const label = container.querySelector("[data-frame-label]");
    if (!label) throw new Error("no frame label to drag");
    const mouse = (type: string, target: EventTarget, clientX: number) =>
      target.dispatchEvent(
        new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          button: 0,
          buttons: 1,
          clientX,
          clientY: 0,
        }),
      );
    await act(async () => {
      mouse("mousedown", label, 0);
      mouse("mousemove", window, 60);
    });

    await press(window);

    expect(onGeometryCommit).not.toHaveBeenCalled();
    await act(async () => {
      mouse("mouseup", window, 60);
    });
    expect(onGeometryCommit).toHaveBeenCalledTimes(1);
  });
});
