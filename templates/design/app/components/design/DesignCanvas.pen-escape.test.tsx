// @vitest-environment happy-dom

import {
  createCornerNode,
  serializePenNodes,
  type PenPath,
} from "@shared/pen-path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CreationTool,
  CreatePrimitiveSpec,
} from "./design-canvas/creation";
import { DesignCanvas } from "./DesignCanvas";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

type CreationPointerEvent =
  | "pointerdown"
  | "pointerup"
  | "pointermove"
  | "pointercancel"
  | "lostpointercapture";

function dispatchPointer(
  target: HTMLElement,
  type: CreationPointerEvent,
  pointerId: number,
  clientX: number,
  clientY: number,
) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    pointerId: { value: pointerId },
    clientX: { value: clientX },
    clientY: { value: clientY },
    button: { value: 0 },
    buttons: { value: type === "pointerup" ? 0 : 1 },
    shiftKey: { value: false },
    altKey: { value: false },
  });
  target.dispatchEvent(event);
}

describe("DesignCanvas creation gestures", () => {
  let container: HTMLDivElement;
  let root: Root;
  let rectSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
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

  async function renderCreationCanvas(
    onCreatePrimitive: (spec: CreatePrimitiveSpec) => string | false | void,
  ) {
    let options: {
      activeCreationTool?: CreationTool | null;
      content?: string;
      selectedPenPathNodeId?: string | null;
      onUpdatePenPath?: (
        nodeId: string,
        path: PenPath,
        nextTool?: "move",
      ) => boolean;
    } = {};
    const render = async () =>
      act(async () => {
        root.render(
          <DesignCanvas
            content={
              options.content ?? "<!doctype html><html><body></body></html>"
            }
            contentKey="screen"
            screenId="screen"
            zoom={100}
            deviceFrame="none"
            interactMode={false}
            editMode
            registerRuntimeBridge={false}
            embeddedFrame={{
              viewportWidth: 800,
              viewportHeight: 600,
              displayWidth: 800,
              displayHeight: 600,
            }}
            activeCreationTool={
              options.activeCreationTool === undefined
                ? "pen"
                : options.activeCreationTool
            }
            selectedPenPathNodeId={options.selectedPenPathNodeId}
            onCreatePrimitive={onCreatePrimitive}
            onUpdatePenPath={options.onUpdatePenPath}
            onElementSelect={() => {}}
            onElementHover={() => {}}
            tweakValues={{}}
          />,
        );
      });
    await render();

    const overlay = container.querySelector<HTMLDivElement>(
      "[data-design-canvas-creation-overlay]",
    );
    expect(overlay).not.toBeNull();
    const capturedPointers = new Set<number>();
    const releasePointerCapture = vi.fn((pointerId: number) => {
      capturedPointers.delete(pointerId);
    });
    Object.defineProperties(overlay!, {
      setPointerCapture: {
        value: (pointerId: number) => capturedPointers.add(pointerId),
      },
      hasPointerCapture: {
        value: (pointerId: number) => capturedPointers.has(pointerId),
      },
      releasePointerCapture: { value: releasePointerCapture },
    });

    const sendPointer = async (
      type: CreationPointerEvent,
      pointerId: number,
      x: number,
      y: number,
    ) => {
      if (type === "lostpointercapture") capturedPointers.delete(pointerId);
      await act(async () => dispatchPointer(overlay!, type, pointerId, x, y));
    };
    const click = async (pointerId: number, x: number, y: number) => {
      await sendPointer("pointerdown", pointerId, x, y);
      await sendPointer("pointerup", pointerId, x, y);
    };
    const pressKey = async (key: "Enter" | "Escape") => {
      await act(async () => {
        window.dispatchEvent(
          new KeyboardEvent("keydown", {
            key,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    };

    return {
      capturedPointers,
      releasePointerCapture,
      click,
      pressKey,
      sendPointer,
      update: async (nextOptions: typeof options) => {
        options = { ...options, ...nextOptions };
        await render();
      },
    };
  }

  it("places a default shape and line with a tap, and uses the final release point for a drag", async () => {
    const create = vi.fn();
    const { click, update, sendPointer, capturedPointers } =
      await renderCreationCanvas(create);
    await update({ activeCreationTool: "rectangle" });
    await click(1, 20, 30);
    expect(create).toHaveBeenNthCalledWith(1, {
      tool: "rectangle",
      rect: { x: 20, y: 30, width: 160, height: 100 },
      fromClick: true,
    });
    await update({ activeCreationTool: "arrow" });
    await click(2, 25, 35);
    expect(create).toHaveBeenNthCalledWith(2, {
      tool: "arrow",
      points: [
        { x: 25, y: 35 },
        { x: 145, y: 35 },
      ],
      fromClick: true,
    });
    await sendPointer("pointerdown", 3, 20, 30);
    await sendPointer("pointerup", 3, 70, 85);
    expect(create).toHaveBeenNthCalledWith(3, {
      tool: "arrow",
      points: [
        { x: 20, y: 30 },
        { x: 70, y: 85 },
      ],
      fromClick: false,
    });
    expect(capturedPointers.size).toBe(0);
  });

  it.each([
    "Escape",
    "pointercancel",
    "lostpointercapture",
    "tool change",
  ] as const)(
    "discards a shape on %s and accepts the next tap",
    async (reason) => {
      const create = vi.fn();
      const { click, update, sendPointer, pressKey, capturedPointers } =
        await renderCreationCanvas(create);
      await update({ activeCreationTool: "rectangle" });
      await sendPointer("pointerdown", 1, 20, 30);
      await sendPointer("pointermove", 1, 90, 80);
      expect(
        container.querySelector("[data-creation-preview-rect]"),
      ).not.toBeNull();
      if (reason === "Escape") await pressKey(reason);
      else if (reason === "tool change")
        await update({ activeCreationTool: "ellipse" });
      else await sendPointer(reason, 1, 90, 80);
      expect(capturedPointers.size).toBe(0);
      expect(
        container.querySelector("[data-creation-preview-rect]"),
      ).toBeNull();
      await sendPointer("pointerup", 1, 90, 80);
      expect(create).not.toHaveBeenCalled();
      await click(2, 100, 120);
      expect(create).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          tool: reason === "tool change" ? "ellipse" : "rectangle",
          fromClick: true,
        }),
      );
    },
  );

  it("ignores another pointer until the first has finished", async () => {
    const create = vi.fn();
    const { click, update, sendPointer } = await renderCreationCanvas(create);
    await update({ activeCreationTool: "line" });
    await sendPointer("pointerdown", 1, 20, 30);
    await sendPointer("pointermove", 1, 60, 40);
    await click(2, 220, 230);
    expect(create).not.toHaveBeenCalled();
    await sendPointer("pointerup", 1, 90, 80);
    expect(create).toHaveBeenCalledExactlyOnceWith({
      tool: "line",
      points: [
        { x: 20, y: 30 },
        { x: 90, y: 80 },
      ],
      fromClick: false,
    });
  });

  it.each(["pointercancel", "lostpointercapture", "tool change"] as const)(
    "rolls back only the unplaced pen anchor on %s",
    async (reason) => {
      const create = vi.fn();
      const { click, update, sendPointer, pressKey, capturedPointers } =
        await renderCreationCanvas(create);
      await click(1, 20, 30);
      await click(2, 80, 90);
      await sendPointer("pointerdown", 3, 125, 145);
      if (reason === "tool change")
        await update({ activeCreationTool: "ellipse" });
      else await sendPointer(reason, 3, 125, 145);
      expect(capturedPointers.size).toBe(0);
      await sendPointer("pointerup", 3, 125, 145);
      if (reason !== "tool change") await pressKey("Enter");
      expect(create).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          tool: "pen",
          points: [
            { x: 20, y: 30 },
            { x: 80, y: 90 },
          ],
        }),
      );
    },
  );

  it("preserves placed anchors when Escape cancels an active anchor gesture", async () => {
    const onCreatePrimitive = vi.fn(() => "created-path");
    const { releasePointerCapture, sendPointer, click, pressKey } =
      await renderCreationCanvas(onCreatePrimitive);

    await click(1, 120, 120);
    await sendPointer("pointerdown", 2, 180, 180);
    await pressKey("Escape");
    expect(releasePointerCapture).toHaveBeenCalledWith(2);
    await sendPointer("pointerup", 2, 180, 180);
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(1);
    expect(onCreatePrimitive).not.toHaveBeenCalled();
  });

  it("preserves an open path when Escape cancels a closing gesture", async () => {
    const onCreatePrimitive = vi.fn(() => "created-path");
    const { releasePointerCapture, sendPointer, click, pressKey } =
      await renderCreationCanvas(onCreatePrimitive);

    await click(1, 120, 120);
    await click(2, 180, 180);
    await sendPointer("pointerdown", 3, 120, 120);
    await pressKey("Escape");
    expect(releasePointerCapture).toHaveBeenCalledWith(3);
    await sendPointer("pointerup", 3, 120, 120);
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(2);
    expect(onCreatePrimitive).not.toHaveBeenCalled();
  });

  it("passes Move intent when Enter finishes a new Pen path", async () => {
    const onCreatePrimitive = vi.fn(() => "created-path");
    const { click, pressKey } = await renderCreationCanvas(onCreatePrimitive);

    await click(1, 120, 120);
    await click(2, 180, 180);
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(2);

    await pressKey("Enter");

    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
    expect(onCreatePrimitive).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: "pen",
        nextTool: "move",
        preserveActiveTool: false,
      }),
    );
  });

  it("keeps a new path visible when its create callback rejects the commit", async () => {
    const onCreatePrimitive = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce("created-path");
    const { click, pressKey } = await renderCreationCanvas(onCreatePrimitive);

    await click(1, 120, 120);
    await click(2, 180, 180);
    await pressKey("Enter");

    expect(onCreatePrimitive).toHaveBeenCalledTimes(1);
    expect(container.querySelector("[data-pen-path-overlay]")).not.toBeNull();
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(2);

    await pressKey("Enter");

    expect(onCreatePrimitive).toHaveBeenCalledTimes(2);
    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
  });

  it("keeps a rejected Pen draft mounted when switching to Move", async () => {
    const onCreatePrimitive = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce("created-path");
    const { click, pressKey, update } =
      await renderCreationCanvas(onCreatePrimitive);

    await click(1, 120, 120);
    await click(2, 180, 180);
    await update({ activeCreationTool: null });

    expect(onCreatePrimitive).toHaveBeenCalledTimes(1);
    expect(
      container
        .querySelector("[data-design-canvas-creation-overlay]")
        ?.classList.contains("pointer-events-none"),
    ).toBe(true);
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(2);

    await update({ activeCreationTool: "pen" });
    await pressKey("Enter");

    expect(onCreatePrimitive).toHaveBeenCalledTimes(2);
    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
  });

  it("keeps a rejected closed path when the user clicks before retrying", async () => {
    const onCreatePrimitive = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce("created-path");
    const { click, pressKey } = await renderCreationCanvas(onCreatePrimitive);

    await click(1, 120, 120);
    await click(2, 180, 180);
    await click(3, 120, 120);

    expect(onCreatePrimitive).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(2);

    await click(4, 300, 300);

    expect(onCreatePrimitive).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(2);
    await pressKey("Enter");

    expect(onCreatePrimitive).toHaveBeenCalledTimes(2);
    expect(onCreatePrimitive).toHaveBeenLastCalledWith(
      expect.objectContaining({
        penPath: expect.objectContaining({ closed: true }),
      }),
    );
    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
  });

  it("retries a rejected continuation update against the same vector", async () => {
    const path: PenPath = {
      closed: false,
      nodes: [
        createCornerNode({ x: 100, y: 100 }),
        createCornerNode({ x: 200, y: 100 }),
      ],
    };
    const onCreatePrimitive = vi.fn();
    const onUpdatePenPath = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const { click, pressKey, update } =
      await renderCreationCanvas(onCreatePrimitive);
    const iframe = container.querySelector<HTMLIFrameElement>(
      "[data-design-preview-iframe]",
    );
    const frameDocument = iframe?.contentDocument;
    expect(frameDocument).not.toBeNull();
    frameDocument!.body.innerHTML = `<svg viewBox="0 0 400 400" data-agent-native-node-id="vector-a" data-an-pen-nodes='${serializePenNodes(path)}'><path d="M 100 100 L 200 100" /></svg>`;
    const svg = frameDocument!.querySelector("svg");
    expect(svg).not.toBeNull();
    Object.defineProperty(svg!, "getScreenCTM", {
      value: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    });
    await update({ selectedPenPathNodeId: "vector-a", onUpdatePenPath });

    await click(1, 200, 100);
    await click(2, 280, 160);
    await pressKey("Enter");

    expect(
      container.querySelectorAll("[data-pen-anchor]").length,
    ).toBeGreaterThanOrEqual(2);
    await pressKey("Enter");

    expect(onUpdatePenPath).toHaveBeenCalledTimes(2);
    expect(onUpdatePenPath).toHaveBeenNthCalledWith(
      1,
      "vector-a",
      expect.objectContaining({ closed: false }),
      undefined,
    );
    expect(onUpdatePenPath).toHaveBeenNthCalledWith(
      2,
      "vector-a",
      expect.objectContaining({ closed: false }),
      undefined,
    );
    expect(onCreatePrimitive).not.toHaveBeenCalled();
    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
  });
});
