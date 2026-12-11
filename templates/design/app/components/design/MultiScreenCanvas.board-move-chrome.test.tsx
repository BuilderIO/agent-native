// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MultiScreenCanvas } from "./MultiScreenCanvas";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const t = (key: string) => key;
vi.mock("@agent-native/core/client/i18n", () => ({ useT: () => t }));

const SOURCE_ID = "board-frame-source";
const SELECTOR = '[data-agent-native-node-id="board-frame"]';

function BoardCanvas() {
  return (
    <MultiScreenCanvas
      screens={[]}
      zoom={100}
      board={{
        boardFileId: "board-file",
        boardFileContent: `<!doctype html><html><body>
          <div data-agent-native-node-id="board-frame" data-an-primitive="frame" style="position:absolute;left:20px;top:40px;width:160px;height:70px"></div>
        </body></html>`,
        boardFrameGeometry: {
          x: -65536,
          y: -65536,
          width: 131072,
          height: 131072,
        },
        boardEditMode: true,
        boardIsActive: true,
        boardSelectedSelector: SELECTOR,
        boardSelectedSourceId: SOURCE_ID,
      }}
      onPick={() => {}}
      onCrossScreenElementDrop={() => {}}
    />
  );
}

describe("board layer move chrome", () => {
  let container: HTMLDivElement;
  let root: Root;
  let rectSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    rectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        right: 800,
        bottom: 600,
        left: 0,
        width: 800,
        height: 600,
        toJSON: () => ({}),
      });
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    rectSpy.mockRestore();
    container.remove();
  });

  async function renderBoard() {
    await act(async () => root.render(<BoardCanvas />));
    const iframe = container.querySelector<HTMLIFrameElement>(
      "[data-board-surface-layer] iframe[data-design-preview-iframe]",
    );
    const boardWindow = iframe?.contentWindow;
    if (!boardWindow) throw new Error("board iframe missing");
    return boardWindow;
  }

  const fromBoard = (boardWindow: Window, data: Record<string, unknown>) =>
    act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", { data, source: boardWindow }),
      );
    });

  const sendRect = (
    boardWindow: Window,
    rect: { left: number; top: number },
    frameLabelRect?: { left: number; top: number; width: number },
  ) =>
    fromBoard(boardWindow, {
      type: "agent-native:board-selection-rect",
      screenId: "board-file",
      selector: SELECTOR,
      sourceId: SOURCE_ID,
      rect: { ...rect, width: 160, height: 70 },
      frameLabelRect: frameLabelRect && { ...frameLabelRect, height: 16 },
      contentOffsetX: 0,
      contentOffsetY: 0,
    });

  const selectionBox = () =>
    container.querySelector<HTMLElement>("[data-board-object-selection-box]");

  it("hides the host selection box in the same task the bridge starts moving the layer", async () => {
    const boardWindow = await renderBoard();
    await sendRect(boardWindow, { left: 20, top: 40 });
    expect(selectionBox()).not.toBeNull();

    const setMoving = (active: boolean) => {
      (
        boardWindow as Window & { __agentNativeLayerMoveActive?: boolean }
      ).__agentNativeLayerMoveActive = active;
      boardWindow.dispatchEvent(new Event("agent-native:layer-move-change"));
    };

    setMoving(true);
    expect(selectionBox()).toBeNull();

    setMoving(false);
    expect(selectionBox()).toBeNull();
    await sendRect(boardWindow, { left: 80, top: 90 });
    expect(selectionBox()).not.toBeNull();
  });

  it("keeps the resize handles off the frame's own name label", async () => {
    const boardWindow = await renderBoard();
    await sendRect(
      boardWindow,
      { left: 20, top: 40 },
      { left: 20, top: 22, width: 40 },
    );
    const handle = (name: string) =>
      selectionBox()?.querySelector<HTMLElement>(
        `[data-resize-handle="${name}"]`,
      );
    expect(handle("n")?.style.top).toBe("-2px");
    expect(handle("nw")?.style.top).toBe("-2px");
    expect(handle("ne")?.style.top).toBe("-11px");
    expect(handle("s")?.style.bottom).toBe("-7px");
  });

  it("draws no host drag ghost over a board layer that is moving on the board", async () => {
    const boardWindow = await renderBoard();
    const drag = (data: Record<string, unknown>) =>
      fromBoard(boardWindow, {
        type: "agent-native:cross-screen-drag",
        screenId: "board-file",
        selector: SELECTOR,
        sourceId: SOURCE_ID,
        sourceDeleteRequestId: "board-move",
        viewportW: 800,
        viewportH: 600,
        ...data,
      });
    await drag({
      phase: "start",
      iframeX: 100,
      iframeY: 75,
      elementRect: { left: 20, top: 40, width: 160, height: 70 },
      pointerOffset: { x: 80, y: 35 },
    });
    for (let step = 1; step <= 6; step += 1) {
      await drag({ phase: "move", iframeX: 100 + step * 20, iframeY: 75 });
      expect(
        container.querySelector("[data-cross-screen-drag-ghost]"),
      ).toBeNull();
    }
  });

  it("re-rendering with unchanged board props sends the board bridge nothing", async () => {
    const boardWindow = await renderBoard();
    const post = vi.spyOn(boardWindow, "postMessage");
    await act(async () => root.render(<BoardCanvas />));
    await act(async () => root.render(<BoardCanvas />));
    expect(post.mock.calls.map(([message]) => message?.type)).toEqual([]);
  });

  async function boardWithControl(attribute: string) {
    const boardWindow = await renderBoard();
    await sendRect(boardWindow, { left: 20, top: 40 });
    const doc = boardWindow.document;
    const overlay = doc.createElement("div");
    overlay.setAttribute("data-agent-native-edit-overlay", "selection");
    const control = doc.createElement("span");
    control.setAttribute(attribute, "nw");
    overlay.append(control);
    doc.body.append(overlay);
    const surface = selectionBox()?.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    );
    if (!surface) throw new Error("drag surface missing");
    return { doc, overlay, control, surface };
  }

  it("hands a press on a bridge radius handle to that handle, not a frame move", async () => {
    const { doc, overlay, control, surface } = await boardWithControl(
      "data-agent-native-radius-handle",
    );
    vi.spyOn(doc, "elementFromPoint").mockReturnValue(control);
    const pressedOn: EventTarget[] = [];
    overlay.addEventListener(
      "mousedown",
      (event) => pressedOn.push(event.target as EventTarget),
      true,
    );
    await act(async () => {
      surface.dispatchEvent(
        new MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true,
          button: 0,
          clientX: 30,
          clientY: 45,
        }),
      );
    });
    expect(pressedOn).toEqual([control]);
    await act(async () => {
      window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    });
  });

  it("forwards hover over the selection into the board, where the radius and padding handles live", async () => {
    const { doc, control, surface } = await boardWithControl(
      "data-agent-native-radius-handle",
    );
    vi.spyOn(doc, "elementFromPoint").mockReturnValue(control);
    const hovered: EventTarget[] = [];
    doc.addEventListener("mousemove", (event) => {
      hovered.push(event.target as EventTarget);
    });
    await act(async () => {
      surface.dispatchEvent(
        new MouseEvent("mousemove", {
          bubbles: true,
          clientX: 30,
          clientY: 45,
        }),
      );
    });
    expect(hovered).toEqual([control]);
  });
});
