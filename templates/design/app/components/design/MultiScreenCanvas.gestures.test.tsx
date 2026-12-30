// @vitest-environment happy-dom

import * as canvasMath from "@shared/canvas-math";
import {
  createCornerNode,
  serializePenNodes,
  type PenPath,
} from "@shared/pen-path";
import { act, type ReactNode, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { findCanvasIframeForScreen } from "./multi-screen/iframe-targeting";
import { SURFACE_PADDING } from "./multi-screen/overview-layout";
import type {
  DuplicateRequest,
  MultiScreenCanvasProps,
  MultiScreenCanvasTool,
} from "./multi-screen/types";
import { MultiScreenCanvas } from "./MultiScreenCanvas";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

function ToolHarness({
  initialTool,
  onBoardDrawPrimitive,
  onToolChange,
}: {
  initialTool: MultiScreenCanvasTool;
  onBoardDrawPrimitive?: MultiScreenCanvasProps["onBoardDrawPrimitive"];
  onToolChange?: (tool: MultiScreenCanvasTool) => void;
}) {
  const [tool, setTool] = useState(initialTool);
  const handleToolChange = (nextTool: MultiScreenCanvasTool) => {
    setTool(nextTool);
    onToolChange?.(nextTool);
  };
  return (
    <MultiScreenCanvas
      screens={[]}
      zoom={100}
      creation={{ activeTool: tool, onActiveToolChange: handleToolChange }}
      onPick={() => {}}
      board={{
        boardFileId: onBoardDrawPrimitive ? "board-file" : undefined,
        onBoardDrawPrimitive,
      }}
    />
  );
}

type PenHarnessProps = Pick<
  MultiScreenCanvasProps,
  | "onCreatePrimitive"
  | "onPrimitivesCreated"
  | "onPrimitiveCreated"
  | "onUpdatePenPath"
  | "selectedPenPathNodeId"
  | "vectorEdit"
> & { screens?: MultiScreenCanvasProps["screens"] };

function PenHarness({
  screens = [
    {
      id: "screen-a",
      filename: "screen-a.html",
      content: "<!doctype html><html><body></body></html>",
    },
  ],
  onCreatePrimitive,
  onPrimitivesCreated,
  onPrimitiveCreated,
  onUpdatePenPath,
  selectedPenPathNodeId,
  vectorEdit,
}: PenHarnessProps) {
  const [tool, setTool] = useState<MultiScreenCanvasTool>("pen");
  return (
    <>
      <output data-active-tool>{tool}</output>
      <MultiScreenCanvas
        screens={screens}
        zoom={100}
        activeId={screens.length > 0 ? "screen-a" : null}
        creation={{
          activeTool: tool,
          onActiveToolChange: setTool,
          onCreatePrimitive,
          onPrimitivesCreated,
          onPrimitiveCreated,
          onUpdatePenPath,
          vectorEdit,
        }}
        geometry={{
          geometryById: {
            "screen-a": { x: 0, y: 0, width: 320, height: 640 },
          },
        }}
        selection={{ selectedPenPathNodeId }}
        onPick={() => {}}
      />
    </>
  );
}

function MultiSelectionHarness({
  onPick,
}: {
  onPick: MultiScreenCanvasProps["onPick"];
}) {
  const [selectedScreenIds, setSelectedScreenIds] = useState([
    "screen-a",
    "screen-b",
  ]);
  return (
    <>
      <output data-selected-screen-ids>{selectedScreenIds.join(",")}</output>
      <MultiScreenCanvas
        screens={[
          {
            id: "screen-a",
            filename: "screen-a.html",
            content: "<!doctype html><html><body></body></html>",
          },
          {
            id: "screen-b",
            filename: "screen-b.html",
            content: "<!doctype html><html><body></body></html>",
          },
        ]}
        zoom={100}
        activeId="screen-a"
        creation={{ activeTool: "move" }}
        selection={{
          selectedScreenIds,
          onSelectionChange: setSelectedScreenIds,
        }}
        geometry={{
          geometryById: {
            "screen-a": { x: 0, y: 0, width: 320, height: 640 },
            "screen-b": { x: 420, y: 0, width: 320, height: 640 },
          },
        }}
        onPick={onPick}
      />
    </>
  );
}

function dispatchMouse(
  target: EventTarget,
  type: "mousedown" | "mousemove" | "mouseup" | "click",
  clientX: number,
  clientY: number,
  modifiers: Pick<MouseEventInit, "shiftKey"> = {},
) {
  target.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: type === "mouseup" ? 0 : 1,
      clientX,
      clientY,
      ...modifiers,
    }),
  );
}

function dispatchMouseAlt(
  target: EventTarget,
  type: "mousedown" | "mousemove" | "mouseup",
  clientX: number,
  clientY: number,
) {
  target.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: type === "mouseup" ? 0 : 1,
      clientX,
      clientY,
      altKey: true,
    }),
  );
}

function dispatchMouseShift(
  target: EventTarget,
  type: "mousedown" | "mousemove" | "mouseup",
  clientX: number,
  clientY: number,
) {
  target.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: type === "mouseup" ? 0 : 1,
      clientX,
      clientY,
      shiftKey: true,
    }),
  );
}

async function nextAnimationFrame() {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

describe("MultiScreenCanvas gesture cancellation and drag thresholds", () => {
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

  async function renderHarness(initialTool: MultiScreenCanvasTool) {
    await act(async () => {
      root.render(<ToolHarness initialTool={initialTool} />);
    });
    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
    expect(surface).not.toBeNull();
    return surface!;
  }

  async function renderPenHarness(props: PenHarnessProps = {}) {
    await act(async () => {
      root.render(<PenHarness {...props} />);
    });
    const surface = container.querySelector<HTMLElement>(
      "[data-multi-screen-canvas-surface]",
    );
    expect(surface).not.toBeNull();
    return surface!;
  }

  async function clickPenAnchor(surface: HTMLElement, x: number, y: number) {
    await act(async () => {
      dispatchMouse(surface, "mousedown", x, y);
      dispatchMouse(window, "mouseup", x, y);
    });
  }

  async function pressKey(key: string) {
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    });
  }

  it("Enter selects a new vector and returns to Move", async () => {
    const onCreatePrimitive = vi.fn(() => "vector-a");
    const onPrimitiveCreated = vi.fn();
    const surface = await renderPenHarness({
      onCreatePrimitive,
      onPrimitiveCreated,
    });

    await clickPenAnchor(surface, 100, 100);
    await clickPenAnchor(surface, 220, 180);
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(2);

    await pressKey("Enter");

    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
    expect(container.querySelector("[data-active-tool]")?.textContent).toBe(
      "move",
    );
    expect(onPrimitiveCreated).toHaveBeenCalledWith("screen-a", "vector-a", {
      nextTool: "move",
    });
  });

  it("Enter cancels an active anchor drag before finishing the path", async () => {
    const committedPaths: Array<PenPath | undefined> = [];
    const onCreatePrimitive: NonNullable<
      MultiScreenCanvasProps["onCreatePrimitive"]
    > = (_screenId, primitive) => {
      committedPaths.push(primitive.penPath);
      return `vector-${committedPaths.length}`;
    };
    const surface = await renderPenHarness({ onCreatePrimitive });

    await clickPenAnchor(surface, 100, 100);
    await clickPenAnchor(surface, 220, 180);
    await act(async () => {
      dispatchMouse(surface, "mousedown", 320, 260);
    });
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(3);

    await pressKey("Enter");

    expect(committedPaths).toHaveLength(1);
    expect(committedPaths[0]?.nodes).toHaveLength(2);
    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
    expect(container.querySelector("[data-active-tool]")?.textContent).toBe(
      "move",
    );

    await act(async () => {
      dispatchMouse(window, "mouseup", 320, 260);
    });

    expect(committedPaths).toHaveLength(1);
    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
  });

  it("Escape discards an empty path and commits a multi-anchor path open", async () => {
    const onCreatePrimitive = vi.fn(() => "vector-a");
    const surface = await renderPenHarness({ onCreatePrimitive });

    await clickPenAnchor(surface, 100, 100);
    await pressKey("Escape");
    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
    expect(onCreatePrimitive).not.toHaveBeenCalled();

    await clickPenAnchor(surface, 120, 120);
    await clickPenAnchor(surface, 240, 200);
    await pressKey("Escape");

    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
    expect(onCreatePrimitive).toHaveBeenCalledWith(
      "screen-a",
      expect.objectContaining({
        penPath: expect.objectContaining({ closed: false }),
      }),
      undefined,
    );
  });

  it("Enter commits a Pen continuation made in vector edit and returns to Move", async () => {
    const onChange = vi.fn((_path: PenPath) => true);
    const onExit = vi.fn();
    const surface = await renderPenHarness({
      screens: [],
      vectorEdit: {
        path: {
          closed: false,
          nodes: [
            createCornerNode({ x: 100, y: 100 }),
            createCornerNode({ x: 200, y: 100 }),
          ],
        },
        originCanvas: { x: 0, y: 0 },
        selectedAnchorIndex: null,
        onSelectedAnchorChange: vi.fn(),
        onChange,
        onExit,
      },
    });

    await act(async () => {
      dispatchMouse(surface, "mousedown", 440, 340);
    });
    expect(onExit).not.toHaveBeenCalled();
    await act(async () => {
      dispatchMouse(surface, "mousedown", 540, 400);
      dispatchMouse(window, "mouseup", 540, 400);
    });
    await pressKey("Enter");

    expect(container.querySelector("[data-active-tool]")?.textContent).toBe(
      "move",
    );
    expect(onExit).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ closed: false, nodes: expect.any(Array) }),
      "commit",
    );
    expect(onChange.mock.calls[0]?.[0].nodes).toHaveLength(3);
  });

  it("Escape retains a rejected Pen continuation so it can be retried", async () => {
    const onChange = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const onExit = vi.fn();
    const surface = await renderPenHarness({
      screens: [],
      vectorEdit: {
        path: {
          closed: false,
          nodes: [
            createCornerNode({ x: 100, y: 100 }),
            createCornerNode({ x: 200, y: 100 }),
          ],
        },
        originCanvas: { x: 0, y: 0 },
        selectedAnchorIndex: null,
        onSelectedAnchorChange: vi.fn(),
        onChange,
        onExit,
      },
    });

    await act(async () => {
      dispatchMouse(surface, "mousedown", 440, 340);
    });
    await act(async () => {
      dispatchMouse(surface, "mousedown", 540, 400);
      dispatchMouse(window, "mouseup", 540, 400);
    });
    await pressKey("Escape");

    expect(onExit).not.toHaveBeenCalled();
    expect(container.querySelector("[data-active-tool]")?.textContent).toBe(
      "pen",
    );
    expect(container.querySelector("[data-pen-path-overlay]")).not.toBeNull();
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(3);

    await pressKey("Escape");

    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ closed: false, nodes: expect.any(Array) }),
      "commit",
    );
    expect(onChange.mock.calls[0]?.[0].nodes).toHaveLength(3);
    expect(onChange.mock.calls[1]?.[0].nodes).toHaveLength(3);
  });

  it("keeps a newer Pen path active when a failed draft persists on retry", async () => {
    const onCreatePrimitive = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce("vector-a");
    const onPrimitiveCreated = vi.fn();
    let surface = await renderPenHarness({
      onCreatePrimitive,
      onPrimitiveCreated,
    });

    await clickPenAnchor(surface, 100, 100);
    await clickPenAnchor(surface, 180, 180);
    await pressKey("Enter");
    expect(container.querySelector("[data-active-tool]")?.textContent).toBe(
      "pen",
    );

    await clickPenAnchor(surface, 220, 120);
    await clickPenAnchor(surface, 280, 180);
    await renderPenHarness({
      screens: [
        {
          id: "screen-a",
          filename: "screen-a.html",
          content: "<!doctype html><html><body><p>updated</p></body></html>",
        },
      ],
      onCreatePrimitive,
      onPrimitiveCreated,
    });

    expect(onPrimitiveCreated).toHaveBeenCalledWith("screen-a", "vector-a", {
      preserveActiveTool: true,
    });
    expect(container.querySelector("[data-active-tool]")?.textContent).toBe(
      "pen",
    );
    expect(container.querySelectorAll("[data-pen-anchor]")).toHaveLength(2);
  });

  it("finalizes every persisted overview draft after a batch retry", async () => {
    const onCreatePrimitive = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(false)
      .mockReturnValueOnce("vector-a")
      .mockReturnValueOnce("vector-b");
    const onPrimitivesCreated = vi.fn();
    let surface = await renderPenHarness({
      onCreatePrimitive,
      onPrimitivesCreated,
    });

    await clickPenAnchor(surface, 100, 100);
    await clickPenAnchor(surface, 180, 180);
    await pressKey("Enter");
    await clickPenAnchor(surface, 220, 120);
    await clickPenAnchor(surface, 280, 180);
    await pressKey("Enter");

    surface = await renderPenHarness({
      screens: [
        {
          id: "screen-a",
          filename: "screen-a.html",
          content: "<!doctype html><html><body><p>updated</p></body></html>",
        },
      ],
      onCreatePrimitive,
      onPrimitivesCreated,
    });

    expect(onPrimitivesCreated).toHaveBeenCalledWith(
      [
        { screenId: "screen-a", nodeId: "vector-a" },
        { screenId: "screen-a", nodeId: "vector-b" },
      ],
      { screenId: "screen-a", nodeId: "vector-b" },
      { preserveActiveTool: true },
    );
  });

  it("retries a rejected overview continuation update against the same vector", async () => {
    const onUpdatePenPath = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const onCreatePrimitive = vi.fn(() => "duplicate-vector");
    const surface = await renderPenHarness({
      onCreatePrimitive,
      onUpdatePenPath,
      selectedPenPathNodeId: "vector-a",
    });
    const iframe = container.querySelector<HTMLIFrameElement>(
      'iframe[data-screen-iframe-id="screen-a"]',
    );
    expect(iframe).not.toBeNull();
    Object.defineProperties(iframe!, {
      clientWidth: { value: 320 },
      clientHeight: { value: 640 },
      getBoundingClientRect: {
        value: () => ({
          x: 48,
          y: 48,
          top: 48,
          right: 368,
          bottom: 688,
          left: 48,
          width: 320,
          height: 640,
          toJSON: () => ({}),
        }),
      },
    });
    const frameDocument = iframe!.contentDocument;
    expect(frameDocument).not.toBeNull();
    frameDocument!.body.innerHTML = `<svg viewBox="0 0 400 400" data-agent-native-node-id="vector-a" data-an-pen-nodes='${serializePenNodes({ closed: false, nodes: [createCornerNode({ x: 100, y: 100 }), createCornerNode({ x: 200, y: 100 })] })}'><path d="M 100 100 L 200 100" /></svg>`;
    const svg = frameDocument!.querySelector("svg");
    expect(svg).not.toBeNull();
    Object.defineProperty(svg!, "getScreenCTM", {
      value: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    });

    await clickPenAnchor(surface, 248, 148);
    await clickPenAnchor(surface, 288, 188);
    await pressKey("Enter");

    expect(container.querySelector("[data-pen-path-overlay]")).not.toBeNull();

    await pressKey("Enter");

    expect(onUpdatePenPath).toHaveBeenCalledTimes(2);
    expect(
      onUpdatePenPath.mock.calls.map(([screenId, nodeId]) => [
        screenId,
        nodeId,
      ]),
    ).toEqual([
      ["screen-a", "vector-a"],
      ["screen-a", "vector-a"],
    ]);
    expect(onCreatePrimitive).not.toHaveBeenCalled();
  });

  it("Escape finishes a board path open and Enter selects Move", async () => {
    type BoardDraw = Parameters<
      NonNullable<MultiScreenCanvasProps["onBoardDrawPrimitive"]>
    >;
    const boardDraws: Array<{
      primitive: BoardDraw[0];
      options: BoardDraw[1];
    }> = [];
    const onBoardDrawPrimitive: NonNullable<
      MultiScreenCanvasProps["onBoardDrawPrimitive"]
    > = (primitive, options) => {
      boardDraws.push({ primitive, options });
      return `vector-${boardDraws.length}`;
    };
    const onToolChange = vi.fn();
    await act(async () => {
      root.render(
        <ToolHarness
          initialTool="pen"
          onBoardDrawPrimitive={onBoardDrawPrimitive}
          onToolChange={onToolChange}
        />,
      );
    });
    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
    expect(surface).not.toBeNull();

    await clickPenAnchor(surface!, 120, 120);
    await clickPenAnchor(surface!, 180, 180);
    await pressKey("Escape");

    expect(boardDraws).toHaveLength(1);
    expect(boardDraws[0]?.primitive.penPath?.closed).toBe(false);

    await clickPenAnchor(surface!, 220, 120);
    await clickPenAnchor(surface!, 280, 180);
    await pressKey("Enter");

    expect(boardDraws).toHaveLength(2);
    expect(boardDraws[1]?.options).toEqual({ nextTool: "move" });
    expect(onToolChange).toHaveBeenLastCalledWith("move");
    expect(container.querySelector("[data-pen-path-overlay]")).toBeNull();
  });

  async function createSelectedDraft(surface: HTMLElement) {
    await act(async () => {
      dispatchMouse(surface, "mousedown", 300, 300);
      dispatchMouse(window, "mouseup", 300, 300);
    });
    const draft = container.querySelector<HTMLElement>("[data-draft-id]");
    expect(draft).not.toBeNull();
    return draft!;
  }

  async function renderSelectedFrame(
    width = 320,
    selected = true,
    onGeometryCommit = vi.fn(),
    breakpointWidths: number[] = [],
    rotation = 0,
  ) {
    const onGeometryChange = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
              breakpointWidths,
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          selection={{ selectedScreenIds: selected ? ["screen-a"] : [] }}
          geometry={{
            geometryById: {
              "screen-a": {
                x: 0,
                y: 0,
                width,
                height: 640,
                ...(rotation ? { rotation } : {}),
              },
            },
            onGeometryChange,
            onGeometryCommit,
          }}
          onPick={() => {}}
          breakpoints={{ onEditBreakpoint: () => {} }}
        />,
      );
    });
    const frame = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"]',
    );
    const label = frame?.querySelector<HTMLElement>("[data-frame-label]");
    expect(frame).not.toBeNull();
    expect(label).not.toBeNull();
    return {
      frame: frame!,
      label: label!,
      onGeometryChange,
      onGeometryCommit,
    };
  }

  async function expectPortaledReviewTargetDoesNotStartGesture(
    target: ReactNode,
    selector: string,
  ) {
    const onLayerMarqueeSelectionChange = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          selection={{
            selectedScreenIds: ["screen-a"],
            onLayerMarqueeSelectionChange,
          }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
            },
          }}
          renderScreenContent={() => (
            <div className="design-canvas-iframe-wrapper">
              {createPortal(target, document.body)}
            </div>
          )}
          onPick={() => {}}
        />,
      );
    });
    const reviewTarget = document.querySelector<HTMLElement>(selector);
    expect(reviewTarget).not.toBeNull();

    await act(async () => {
      dispatchMouse(reviewTarget!, "mousedown", 160, 160);
      dispatchMouse(window, "mouseup", 160, 160);
    });

    expect(onLayerMarqueeSelectionChange).not.toHaveBeenCalled();
  }

  async function renderDelayedTwoScreenMarquee({
    activeId,
    selectedElementScreenId = null,
    selectedLayerSelectorGroupsByScreen,
    screenIds = ["screen-a", "screen-b"],
    initialActiveTool = "move",
  }: {
    activeId?: string | null;
    initialActiveTool?: MultiScreenCanvasTool;
    selectedElementScreenId?: string | null;
    selectedLayerSelectorGroupsByScreen?: Record<string, string[][]>;
    screenIds?: string[];
  } = {}) {
    const onLayerMarqueeSelectionChange =
      vi.fn<
        NonNullable<MultiScreenCanvasProps["onLayerMarqueeSelectionChange"]>
      >();
    const screens = screenIds.map((id) => ({
      id,
      filename: `${id}.html`,
      content: "",
    }));
    const renderCanvas = async (
      nextSelection: {
        activeId?: string | null;
        activeTool?: MultiScreenCanvasTool;
        clearSelectionRequest?: number;
        selectedElementScreenId?: string | null;
        selectedLayerSelectorGroupsByScreen?: Record<string, string[][]>;
      } = {},
    ) => {
      await act(async () => {
        root.render(
          <MultiScreenCanvas
            screens={screens}
            zoom={100}
            activeId={nextSelection.activeId}
            creation={{
              activeTool: nextSelection.activeTool ?? initialActiveTool,
            }}
            selection={{
              clearSelectionRequest: nextSelection.clearSelectionRequest,
              selectedElementScreenId: nextSelection.selectedElementScreenId,
              selectedLayerSelectorGroupsByScreen:
                nextSelection.selectedLayerSelectorGroupsByScreen,
              onLayerMarqueeSelectionChange,
            }}
            geometry={{
              geometryById: Object.fromEntries(
                screenIds.map((id, index) => [
                  id,
                  { x: index * 400, y: 0, width: 320, height: 240 },
                ]),
              ),
            }}
            metadataById={Object.fromEntries(
              screenIds.map((id) => [id, { width: 1440, height: 900 }]),
            )}
            renderScreenContent={(screen) => (
              <iframe data-screen-iframe-id={screen.id} />
            )}
            onPick={() => {}}
          />,
        );
      });
    };
    await renderCanvas({
      activeId,
      activeTool: initialActiveTool,
      selectedElementScreenId,
      selectedLayerSelectorGroupsByScreen,
    });

    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
    const screenFrames = new Map(
      screenIds.map((id) => [
        id,
        container.querySelector<HTMLIFrameElement>(
          `iframe[data-screen-iframe-id="${id}"]`,
        ),
      ]),
    );
    const screenA = screenFrames.get("screen-a");
    const screenB = screenFrames.get("screen-b");
    const screenC = screenFrames.get("screen-c");
    const world = container.querySelector<HTMLElement>(
      "[data-multi-screen-canvas-world]",
    );
    expect(surface).not.toBeNull();
    expect(screenA?.contentWindow).not.toBeNull();
    expect(screenB?.contentWindow).not.toBeNull();
    if (screenIds.includes("screen-c")) {
      expect(screenC?.contentWindow).not.toBeNull();
    }
    expect(world).not.toBeNull();

    const transform = world!.style.transform.match(
      /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([-\d.]+)\)/,
    );
    expect(transform).not.toBeNull();
    const [, panX, panY, scale] = transform!;
    const clientPointForCanvas = (x: number, y: number) => ({
      clientX: Number(panX) + (SURFACE_PADDING + x) * Number(scale),
      clientY: Number(panY) + (SURFACE_PADDING + y) * Number(scale),
    });
    const candidate = (sourceId: string) => ({
      tagName: "article",
      sourceId,
      selector: `[data-agent-native-node-id="${sourceId}"]`,
      boundingRect: { x: 500, y: 100, width: 100, height: 100 },
    });
    const delayedReplies: Array<{
      correlationId: string;
      payload: unknown[];
      screenId: string;
    }> = [];
    const postMessageSpies = [...screenFrames.entries()].map(
      ([screenId, iframe]) =>
        vi
          .spyOn(iframe!.contentWindow!, "postMessage")
          .mockImplementation((message: unknown) => {
            if (
              !message ||
              typeof message !== "object" ||
              (message as { type?: string }).type !==
                "agent-native:collect-selectable-rects"
            ) {
              return;
            }
            const data = message as {
              correlationId: string;
              includePortableStyleSnapshot?: boolean;
            };
            if (data.includePortableStyleSnapshot) {
              window.dispatchEvent(
                new MessageEvent("message", {
                  data: {
                    type: "agent-native:selectable-rects-result",
                    correlationId: data.correlationId,
                    payload: [candidate(`${screenId}-layer`)],
                  },
                  source: iframe!.contentWindow,
                }),
              );
              return;
            }
            if (screenId === "screen-a") {
              window.dispatchEvent(
                new MessageEvent("message", {
                  data: {
                    type: "agent-native:selectable-rects-result",
                    correlationId: data.correlationId,
                    payload: [candidate(`${screenId}-layer`)],
                  },
                  source: iframe!.contentWindow,
                }),
              );
            } else {
              delayedReplies.push({
                screenId,
                correlationId: data.correlationId,
                payload: [candidate(`${screenId}-layer`)],
              });
            }
          }),
    );

    return {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      renderCanvas,
      screenC,
      screenB: screenB!,
      surface: surface!,
    };
  }

  it("does not steal focus from review controls rendered over a screen", async () => {
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content:
                "<!doctype html><html><body><button>Layer</button></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "comment" }}
          activeId="screen-a"
          selection={{ selectedScreenIds: ["screen-a"] }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
            },
          }}
          renderScreenContent={() => (
            <div className="design-canvas-iframe-wrapper">
              <div data-review-popover>
                <textarea aria-label="Edit prompt" />
              </div>
            </div>
          )}
          onPick={() => {}}
        />,
      );
    });
    const editPrompt = container.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="Edit prompt"]',
    );
    expect(editPrompt).not.toBeNull();
    editPrompt!.focus();

    await act(async () => {
      dispatchMouse(editPrompt!, "mousedown", 160, 160);
    });

    expect(document.activeElement).toBe(editPrompt);
  });

  it("does not start a canvas gesture from the portaled review click plane", async () => {
    await expectPortaledReviewTargetDoesNotStartGesture(
      <div data-review-click-plane />,
      "[data-review-click-plane]",
    );
  });

  it("does not start a canvas gesture from a portaled review menu", async () => {
    await expectPortaledReviewTargetDoesNotStartGesture(
      <button type="button" data-review-popover />,
      "[data-review-popover]",
    );
  });

  it("routes an empty overview click to comment placement", async () => {
    const onCommentPin = vi.fn();
    const onLayerMarqueeSelectionChange = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[]}
          zoom={200}
          creation={{ activeTool: "comment" }}
          review={{ onCommentPin }}
          selection={{ onLayerMarqueeSelectionChange }}
          onPick={() => {}}
        />,
      );
    });
    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
    expect(surface).not.toBeNull();

    await act(async () => {
      dispatchMouse(surface!, "mousedown", 160, 180);
      dispatchMouse(window, "mouseup", 160, 180);
    });

    expect(onCommentPin).toHaveBeenCalledWith({
      x: -160,
      y: -150,
    });
    expect(onLayerMarqueeSelectionChange).not.toHaveBeenCalled();
  });

  it("dedupes an unchanged empty layer marquee selection across ticks, then always sends one final report at mouseup", async () => {
    const onLayerMarqueeSelectionChange = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[]}
          zoom={100}
          creation={{ activeTool: "move" }}
          onPick={() => {}}
          selection={{ onLayerMarqueeSelectionChange }}
        />,
      );
    });
    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
    expect(surface).not.toBeNull();

    await act(async () => {
      dispatchMouse(surface!, "mousedown", 100, 100);
      dispatchMouse(window, "mousemove", 140, 140);
      dispatchMouse(window, "mousemove", 180, 180);
      dispatchMouse(window, "mouseup", 180, 180);
    });

    expect(onLayerMarqueeSelectionChange).toHaveBeenCalledTimes(2);
    expect(onLayerMarqueeSelectionChange).toHaveBeenNthCalledWith(
      1,
      [],
      expect.objectContaining({ source: "marquee" }),
    );
    expect(onLayerMarqueeSelectionChange).toHaveBeenNthCalledWith(
      2,
      [],
      expect.objectContaining({ source: "marquee", final: true }),
    );
  });

  it("waits for every intersected screen reply before finalizing a marquee", async () => {
    const {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      screenB,
      surface,
    } = await renderDelayedTwoScreenMarquee();
    const origin = clientPointForCanvas(100, -20);
    const end = clientPointForCanvas(600, 100);

    try {
      await act(async () => {
        dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY);
        dispatchMouse(window, "mousemove", end.clientX, end.clientY);
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(delayedReplies).toHaveLength(1);

      await act(async () => {
        dispatchMouse(window, "mouseup", end.clientX, end.clientY);
        await Promise.resolve();
      });

      expect(
        onLayerMarqueeSelectionChange.mock.calls.some(
          ([, intent]) => intent?.final === true,
        ),
      ).toBe(false);

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[0]!.correlationId,
              payload: delayedReplies[0]!.payload,
            },
            source: screenB.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      const finalCalls = onLayerMarqueeSelectionChange.mock.calls.filter(
        ([, intent]) => intent?.final === true,
      );
      expect(
        finalCalls,
        JSON.stringify(
          onLayerMarqueeSelectionChange.mock.calls.map(([, intent]) => intent),
        ),
      ).toHaveLength(1);
      expect(
        finalCalls[0]?.[0].map(
          (item: { info: { sourceId?: string } }) => item.info.sourceId,
        ),
      ).toEqual(["screen-a-layer", "screen-b-layer"]);
    } finally {
      postMessageSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it.each([100, 1_000, 10_000])(
    "keeps overview marquee hit tests local with %i distant layers",
    async (layerCount) => {
      const {
        clientPointForCanvas,
        delayedReplies,
        onLayerMarqueeSelectionChange,
        postMessageSpies,
        screenB,
        surface,
      } = await renderDelayedTwoScreenMarquee();
      const move = (x: number, y: number) => {
        const point = clientPointForCanvas(x, y);
        dispatchMouse(window, "mousemove", point.clientX, point.clientY);
      };
      const candidate = (sourceId: string, x: number, y: number) => ({
        tagName: "article",
        sourceId,
        selector: `[data-agent-native-node-id="${sourceId}"]`,
        boundingRect: { x, y, width: 4, height: 4 },
      });
      const intersection = vi.spyOn(canvasMath, "rotatedRectIntersects");

      try {
        await act(async () => {
          const origin = clientPointForCanvas(375, -20);
          dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY);
          move(405, 5);
          await nextAnimationFrame();
        });
        expect(delayedReplies).toHaveLength(1);
        const reply = delayedReplies[0] as
          | (typeof delayedReplies)[number]
          | undefined;
        if (!reply) throw new Error("expected one delayed marquee reply");

        await act(async () => {
          window.dispatchEvent(
            new MessageEvent("message", {
              data: {
                type: "agent-native:selectable-rects-result",
                correlationId: reply.correlationId,
                payload: [
                  candidate("second-column", 36, 10),
                  ...Array.from({ length: layerCount }, (_, index) =>
                    candidate(
                      `distant-${index}`,
                      400 + (index % 100) * 8,
                      100 + Math.floor(index / 100) * 8,
                    ),
                  ),
                  candidate("first-column", 8, 10),
                ],
              },
              source: screenB.contentWindow,
            }),
          );
        });
        expect(onLayerMarqueeSelectionChange).toHaveBeenLastCalledWith(
          [
            expect.objectContaining({
              info: expect.objectContaining({ sourceId: "first-column" }),
            }),
          ],
          expect.objectContaining({ source: "marquee" }),
        );

        intersection.mockClear();
        await act(async () => {
          move(412, 6);
          await nextAnimationFrame();
        });
        expect(onLayerMarqueeSelectionChange).toHaveBeenLastCalledWith(
          [
            expect.objectContaining({
              info: expect.objectContaining({ sourceId: "second-column" }),
            }),
            expect.objectContaining({
              info: expect.objectContaining({ sourceId: "first-column" }),
            }),
          ],
          expect.objectContaining({ source: "marquee" }),
        );
        expect(intersection.mock.calls.length).toBeLessThan(16);
      } finally {
        intersection.mockRestore();
        postMessageSpies.forEach((spy) => spy.mockRestore());
      }
    },
  );

  it("retires a released marquee before a newer gesture can finalize", async () => {
    const {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      screenB,
      surface,
    } = await renderDelayedTwoScreenMarquee();
    const origin = clientPointForCanvas(100, -20);
    const end = clientPointForCanvas(600, 100);
    const empty = clientPointForCanvas(-100, -100);

    try {
      await act(async () => {
        dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY);
        dispatchMouse(window, "mousemove", end.clientX, end.clientY);
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        dispatchMouse(window, "mouseup", end.clientX, end.clientY);
        await Promise.resolve();
      });
      expect(delayedReplies).toHaveLength(1);
      expect(
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.final === true,
        ),
      ).toHaveLength(0);

      await act(async () => {
        dispatchMouse(surface, "mousedown", empty.clientX, empty.clientY);
        dispatchMouse(window, "mouseup", empty.clientX, empty.clientY);
        await Promise.resolve();
      });

      const newerGestureFinalCalls =
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.final === true,
        );
      expect(newerGestureFinalCalls).toHaveLength(1);
      expect(newerGestureFinalCalls[0]?.[0]).toEqual([]);

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[0]!.correlationId,
              payload: delayedReplies[0]!.payload,
            },
            source: screenB.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.final === true,
        ),
      ).toHaveLength(1);
    } finally {
      postMessageSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it("drops a released marquee when the host changes after echoing its preview", async () => {
    const {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      renderCanvas,
      screenB,
      surface,
    } = await renderDelayedTwoScreenMarquee();
    const origin = clientPointForCanvas(100, -20);
    const firstScreenHit = clientPointForCanvas(200, 80);
    const end = clientPointForCanvas(600, 100);

    try {
      await act(async () => {
        dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY);
        dispatchMouse(
          window,
          "mousemove",
          firstScreenHit.clientX,
          firstScreenHit.clientY,
        );
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        dispatchMouse(window, "mousemove", end.clientX, end.clientY);
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        dispatchMouse(window, "mouseup", end.clientX, end.clientY);
        await Promise.resolve();
      });
      expect(delayedReplies).toHaveLength(1);

      const previewSelection = onLayerMarqueeSelectionChange.mock.calls.find(
        ([selection, intent]) =>
          intent?.final !== true &&
          selection.some((item) => item.info.sourceId === "screen-a-layer"),
      )?.[0];
      expect(previewSelection).toBeDefined();
      const previewGroups: Record<string, string[][]> = {};
      for (const item of previewSelection!) {
        if (!item.info.selector) throw new Error("preview selector is missing");
        previewGroups[item.screenId] = [
          ...(previewGroups[item.screenId] ?? []),
          [item.info.selector],
        ];
      }
      await renderCanvas({
        activeId: "screen-a",
        selectedElementScreenId: "screen-a",
        selectedLayerSelectorGroupsByScreen: previewGroups,
      });
      await renderCanvas({
        activeId: "screen-b",
        selectedElementScreenId: "screen-b",
        selectedLayerSelectorGroupsByScreen: {
          "screen-b": [['[data-agent-native-node-id="external-layer"]']],
        },
      });

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[0]!.correlationId,
              payload: delayedReplies[0]!.payload,
            },
            source: screenB.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.final === true,
        ),
      ).toHaveLength(0);
      expect(
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.cancelled === true,
        ),
      ).toHaveLength(1);
    } finally {
      postMessageSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it("finalizes a released marquee after its preview selection is echoed by the host", async () => {
    const {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      renderCanvas,
      screenB,
      surface,
    } = await renderDelayedTwoScreenMarquee();
    const origin = clientPointForCanvas(100, -20);
    const firstScreenHit = clientPointForCanvas(200, 80);
    const end = clientPointForCanvas(600, 100);

    try {
      await act(async () => {
        dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY);
        dispatchMouse(
          window,
          "mousemove",
          firstScreenHit.clientX,
          firstScreenHit.clientY,
        );
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
      });

      const previewCall = onLayerMarqueeSelectionChange.mock.calls.find(
        ([selection, intent]) =>
          intent?.final !== true &&
          selection.some((item) => item.info.sourceId === "screen-a-layer"),
      );
      expect(previewCall).toBeDefined();
      const previewSelection = previewCall![0];
      const previewScreens = new Set(
        previewSelection.map((item) => item.screenId),
      );
      const selectedLayerSelectorGroupsByScreen: Record<string, string[][]> =
        {};
      for (const item of previewSelection) {
        if (!item.info.selector) throw new Error("preview selector is missing");
        selectedLayerSelectorGroupsByScreen[item.screenId] = [
          ...(selectedLayerSelectorGroupsByScreen[item.screenId] ?? []),
          [item.info.selector],
        ];
      }
      const primaryPreviewScreen =
        previewSelection[previewSelection.length - 1]?.screenId ?? null;
      const selectedElementScreenId =
        previewScreens.size === 1 ? primaryPreviewScreen : null;

      await act(async () => {
        dispatchMouse(window, "mousemove", end.clientX, end.clientY);
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        dispatchMouse(window, "mouseup", end.clientX, end.clientY);
        await Promise.resolve();
      });
      expect(delayedReplies).toHaveLength(1);

      await renderCanvas({
        activeId: primaryPreviewScreen,
        selectedElementScreenId,
        selectedLayerSelectorGroupsByScreen,
      });

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[0]!.correlationId,
              payload: delayedReplies[0]!.payload,
            },
            source: screenB.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      const finalCalls = onLayerMarqueeSelectionChange.mock.calls.filter(
        ([, intent]) => intent?.final === true,
      );
      expect(finalCalls).toHaveLength(1);
      expect(
        finalCalls[0]?.[0].map(
          (item: { info: { sourceId?: string } }) => item.info.sourceId,
        ),
      ).toEqual(["screen-a-layer", "screen-b-layer"]);
    } finally {
      postMessageSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it("does not cancel when an earlier marquee callback is committed after release", async () => {
    const {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      renderCanvas,
      screenB,
      surface,
    } = await renderDelayedTwoScreenMarquee({
      activeId: "screen-b",
      selectedElementScreenId: "screen-b",
      selectedLayerSelectorGroupsByScreen: {
        "screen-b": [['[data-agent-native-node-id="existing-screen-b"]']],
      },
    });
    const origin = clientPointForCanvas(100, -20);
    const firstScreenHit = clientPointForCanvas(200, 80);
    const end = clientPointForCanvas(600, 100);

    try {
      await act(async () => {
        dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY);
        dispatchMouse(
          window,
          "mousemove",
          firstScreenHit.clientX,
          firstScreenHit.clientY,
        );
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
      });

      const previewCalls = onLayerMarqueeSelectionChange.mock.calls.filter(
        ([, intent]) => intent?.final !== true && !intent?.resetHistory,
      );
      expect(
        previewCalls.some(([selection]) =>
          selection.some((item) => item.info.sourceId === "screen-a-layer"),
        ),
      ).toBe(true);

      await act(async () => {
        dispatchMouse(window, "mousemove", end.clientX, end.clientY);
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        dispatchMouse(window, "mouseup", end.clientX, end.clientY);
        await Promise.resolve();
      });
      expect(delayedReplies).toHaveLength(1);

      await renderCanvas({
        activeId: "screen-b",
        selectedElementScreenId: null,
        selectedLayerSelectorGroupsByScreen: {},
      });

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[0]!.correlationId,
              payload: delayedReplies[0]!.payload,
            },
            source: screenB.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      const finalCalls = onLayerMarqueeSelectionChange.mock.calls.filter(
        ([, intent]) => intent?.final === true,
      );
      expect(finalCalls).toHaveLength(1);
      expect(finalCalls[0]?.[0].map((item) => item.info.sourceId)).toEqual([
        "screen-a-layer",
        "screen-b-layer",
      ]);
    } finally {
      postMessageSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it("does not cancel when an earlier preview is echoed after a later preview", async () => {
    const {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      renderCanvas,
      screenB,
      screenC,
      surface,
    } = await renderDelayedTwoScreenMarquee({
      screenIds: ["screen-a", "screen-b", "screen-c"],
    });
    const origin = clientPointForCanvas(100, -20);
    const firstScreenHit = clientPointForCanvas(200, 80);
    const firstPreviewEnd = clientPointForCanvas(600, 100);
    const finalEnd = clientPointForCanvas(1500, 100);

    try {
      await act(async () => {
        dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY);
        dispatchMouse(
          window,
          "mousemove",
          firstScreenHit.clientX,
          firstScreenHit.clientY,
        );
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        dispatchMouse(
          window,
          "mousemove",
          firstPreviewEnd.clientX,
          firstPreviewEnd.clientY,
        );
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
      });
      const firstPreview = onLayerMarqueeSelectionChange.mock.calls.find(
        ([selection, intent]) =>
          intent?.final !== true &&
          selection.some((item) => item.info.sourceId === "screen-a-layer"),
      )?.[0];
      expect(firstPreview).toBeDefined();
      expect(delayedReplies.map((reply) => reply.screenId)).toEqual([
        "screen-b",
      ]);

      await act(async () => {
        dispatchMouse(window, "mousemove", finalEnd.clientX, finalEnd.clientY);
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[0]!.correlationId,
              payload: delayedReplies[0]!.payload,
            },
            source: screenB.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      const laterPreview = onLayerMarqueeSelectionChange.mock.calls.find(
        ([selection, intent]) =>
          intent?.final !== true &&
          selection.some((item) => item.info.sourceId === "screen-b-layer"),
      )?.[0];
      expect(laterPreview?.map((item) => item.info.sourceId)).toEqual([
        "screen-a-layer",
        "screen-b-layer",
      ]);
      expect(delayedReplies.map((reply) => reply.screenId)).toEqual([
        "screen-b",
        "screen-c",
      ]);

      await act(async () => {
        dispatchMouse(window, "mouseup", finalEnd.clientX, finalEnd.clientY);
        await Promise.resolve();
      });
      expect(delayedReplies).toHaveLength(2);

      const firstPreviewGroups: Record<string, string[][]> = {};
      for (const item of firstPreview!) {
        if (!item.info.selector) throw new Error("preview selector is missing");
        firstPreviewGroups[item.screenId] = [
          ...(firstPreviewGroups[item.screenId] ?? []),
          [item.info.selector],
        ];
      }
      await renderCanvas({
        activeId: "screen-a",
        selectedElementScreenId: "screen-a",
        selectedLayerSelectorGroupsByScreen: firstPreviewGroups,
      });

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[1]!.correlationId,
              payload: delayedReplies[1]!.payload,
            },
            source: screenC!.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      const finalCalls = onLayerMarqueeSelectionChange.mock.calls.filter(
        ([, intent]) => intent?.final === true,
      );
      expect(finalCalls).toHaveLength(1);
      expect(finalCalls[0]?.[0].map((item) => item.info.sourceId)).toEqual([
        "screen-a-layer",
        "screen-b-layer",
        "screen-c-layer",
      ]);
    } finally {
      postMessageSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it("drops a released marquee when draft selection changes before its reply", async () => {
    const {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      renderCanvas,
      screenB,
      surface,
    } = await renderDelayedTwoScreenMarquee({ initialActiveTool: "rect" });
    const origin = clientPointForCanvas(100, -20);
    const end = clientPointForCanvas(600, 100);

    await act(async () => {
      dispatchMouse(surface, "mousedown", 300, 300);
      dispatchMouse(window, "mouseup", 300, 300);
    });
    const draft = container.querySelector<HTMLElement>("[data-draft-id]");
    expect(draft).not.toBeNull();
    await renderCanvas({ activeTool: "move" });

    try {
      await act(async () => {
        dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY, {
          shiftKey: true,
        });
        dispatchMouse(window, "mousemove", end.clientX, end.clientY, {
          shiftKey: true,
        });
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        dispatchMouse(window, "mouseup", end.clientX, end.clientY, {
          shiftKey: true,
        });
        await Promise.resolve();
      });
      expect(delayedReplies).toHaveLength(1);
      const cancellationsBeforeDraftChange =
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.cancelled === true,
        ).length;

      await renderCanvas({ activeTool: "move", clearSelectionRequest: 1 });

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[0]!.correlationId,
              payload: delayedReplies[0]!.payload,
            },
            source: screenB.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.final === true,
        ),
      ).toHaveLength(0);
      expect(
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.cancelled === true,
        ),
      ).toHaveLength(cancellationsBeforeDraftChange + 1);
    } finally {
      postMessageSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it("cancels a released marquee on Escape without accepting a late reply", async () => {
    const {
      clientPointForCanvas,
      delayedReplies,
      onLayerMarqueeSelectionChange,
      postMessageSpies,
      screenB,
      surface,
    } = await renderDelayedTwoScreenMarquee();
    const origin = clientPointForCanvas(100, -20);
    const end = clientPointForCanvas(600, 100);

    try {
      await act(async () => {
        dispatchMouse(surface, "mousedown", origin.clientX, origin.clientY);
        dispatchMouse(window, "mousemove", end.clientX, end.clientY);
        await nextAnimationFrame();
        await Promise.resolve();
        await Promise.resolve();
        dispatchMouse(window, "mouseup", end.clientX, end.clientY);
        await Promise.resolve();
      });
      expect(delayedReplies).toHaveLength(1);

      await act(async () => {
        window.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true,
          }),
        );
      });

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: {
              type: "agent-native:selectable-rects-result",
              correlationId: delayedReplies[0]!.correlationId,
              payload: delayedReplies[0]!.payload,
            },
            source: screenB.contentWindow,
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.final === true,
        ),
      ).toHaveLength(0);
      expect(
        onLayerMarqueeSelectionChange.mock.calls.filter(
          ([, intent]) => intent?.cancelled === true,
        ),
      ).toHaveLength(1);
      expect(
        onLayerMarqueeSelectionChange.mock.calls.find(
          ([, intent]) => intent?.cancelled === true,
        )?.[1],
      ).toMatchObject({ restoreHostSelection: true });
    } finally {
      postMessageSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it("caches the surface rect across marquee move frames", async () => {
    const onLayerMarqueeSelectionChange = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[]}
          zoom={100}
          creation={{ activeTool: "move" }}
          onPick={() => {}}
          selection={{ onLayerMarqueeSelectionChange }}
        />,
      );
    });
    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
    expect(surface).not.toBeNull();
    const surfaceRectSpy = vi.spyOn(surface!, "getBoundingClientRect");
    surfaceRectSpy.mockClear();

    await act(async () => {
      dispatchMouse(surface!, "mousedown", 100, 100);
      for (const point of [140, 180, 220, 260]) {
        dispatchMouse(window, "mousemove", point, point);
        await nextAnimationFrame();
      }
      dispatchMouse(window, "mouseup", 260, 260);
    });

    expect(surfaceRectSpy).toHaveBeenCalledTimes(1);
    surfaceRectSpy.mockRestore();
  });

  it("keeps the selection box moving when the drag also selects the frame", async () => {
    const { frame, label } = await renderSelectedFrame(320, false);
    expect(container.querySelector("[data-frame-selection-box]")).toBeNull();

    await act(async () => {
      dispatchMouse(label, "mousedown", 320, 100);
    });

    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    expect(selectionBox).not.toBeNull();
    const before = {
      frameLeft: Number.parseFloat(frame.style.left),
      frameTop: Number.parseFloat(frame.style.top),
      boxLeft: Number.parseFloat(selectionBox!.style.left),
      boxTop: Number.parseFloat(selectionBox!.style.top),
    };

    await act(async () => {
      dispatchMouse(window, "mousemove", 355, 125);
      await nextAnimationFrame();
    });

    const frameDelta = {
      x: Number.parseFloat(frame.style.left) - before.frameLeft,
      y: Number.parseFloat(frame.style.top) - before.frameTop,
    };
    const boxDelta = {
      x: Number.parseFloat(selectionBox!.style.left) - before.boxLeft,
      y: Number.parseFloat(selectionBox!.style.top) - before.boxTop,
    };
    expect(frameDelta).toEqual(boxDelta);

    await act(async () => {
      dispatchMouse(window, "mouseup", 355, 125);
    });
  });

  it("reserves an empty screen body for frame selection", async () => {
    const onPick = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
            },
          }}
          renderScreenContent={() => (
            <div className="design-canvas-iframe-wrapper" />
          )}
          onPick={onPick}
        />,
      );
    });
    const interactiveBody = container.querySelector<HTMLElement>(
      ".design-canvas-iframe-wrapper",
    );
    const screenCard =
      container.querySelector<HTMLElement>("[data-screen-card]");
    expect(interactiveBody).not.toBeNull();
    expect(screenCard).not.toBeNull();
    expect(interactiveBody?.parentElement?.style.pointerEvents).toBe("none");

    await act(async () => {
      screenCard!.click();
    });

    expect(onPick).toHaveBeenCalledWith("screen-a");
    expect(
      container.querySelector("[data-frame-selection-box]"),
    ).not.toBeNull();
    expect(interactiveBody?.parentElement?.style.pointerEvents).toBe("auto");
  });

  it("keeps inactive-screen drags camera-neutral until a click completes", async () => {
    const onPick = vi.fn();
    const onSelectForGesture = vi.fn();
    const screenB = {
      id: "screen-b",
      filename: "screen-b.html",
      content: "<!doctype html><html><body></body></html>",
    };
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
            },
            screenB,
          ]}
          zoom={100}
          activeId="screen-a"
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
              "screen-b": { x: 420, y: 0, width: 320, height: 640 },
            },
          }}
          onPick={onPick}
          onSelectForGesture={onSelectForGesture}
        />,
      );
    });

    const screenCard = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-b"] [data-screen-card]',
    );
    const frame = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-b"]',
    );
    expect(screenCard).not.toBeNull();
    expect(frame).not.toBeNull();
    const leftBefore = Number.parseFloat(frame!.style.left);

    await act(async () => {
      dispatchMouse(screenCard!, "mousedown", 500, 400);
      dispatchMouse(window, "mousemove", 540, 400);
      await nextAnimationFrame();
      dispatchMouse(window, "mouseup", 540, 400);
      dispatchMouse(screenCard!, "click", 540, 400);
    });

    expect(onSelectForGesture).toHaveBeenCalledOnce();
    expect(onSelectForGesture).toHaveBeenCalledWith("screen-b");
    expect(onPick).not.toHaveBeenCalled();
    expect(Number.parseFloat(frame!.style.left)).toBeGreaterThan(leftBefore);

    onSelectForGesture.mockClear();
    await act(async () => {
      dispatchMouse(screenCard!, "mousedown", 600, 400);
      dispatchMouse(window, "mouseup", 600, 400);
      dispatchMouse(screenCard!, "click", 600, 400);
    });
    expect(onSelectForGesture).toHaveBeenCalledWith("screen-b");
    expect(onPick).toHaveBeenCalledWith("screen-b");
  });

  it("keeps screen content with child layers interactive before frame selection", async () => {
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content:
                "<!doctype html><html><body><button>Layer</button></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
            },
          }}
          renderScreenContent={() => (
            <div className="design-canvas-iframe-wrapper" />
          )}
          onPick={() => {}}
        />,
      );
    });

    const interactiveBody = container.querySelector<HTMLElement>(
      ".design-canvas-iframe-wrapper",
    );
    expect(interactiveBody?.parentElement?.style.pointerEvents).toBe("auto");
  });

  it("reserves live URL screen bodies for frame selection until selected", async () => {
    const render = async (selectedScreenIds: string[] = []) => {
      await act(async () => {
        root.render(
          <MultiScreenCanvas
            screens={[
              {
                id: "screen-a",
                filename: "screen-a.html",
                content: "http://localhost:3102/library",
                sourceType: "localhost",
              },
            ]}
            zoom={100}
            creation={{ activeTool: "move" }}
            selection={{ selectedScreenIds }}
            geometry={{
              geometryById: {
                "screen-a": { x: 0, y: 0, width: 320, height: 640 },
              },
            }}
            renderScreenContent={() => (
              <div className="design-canvas-iframe-wrapper" />
            )}
            onPick={() => {}}
          />,
        );
      });
    };

    await render();
    const interactiveBody = container.querySelector<HTMLElement>(
      ".design-canvas-iframe-wrapper",
    );
    expect(interactiveBody?.parentElement?.style.pointerEvents).toBe("none");

    await render(["screen-a"]);
    expect(interactiveBody?.parentElement?.style.pointerEvents).toBe("auto");
  });

  it("drags a selected frame from its selection outline", async () => {
    const { frame } = await renderSelectedFrame();
    const dragSurface = container.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    );
    expect(dragSurface).not.toBeNull();
    const before = { left: frame.style.left, top: frame.style.top };

    await act(async () => {
      dispatchMouse(dragSurface!, "mousedown", 320, 740);
      dispatchMouse(window, "mousemove", 355, 765);
      await nextAnimationFrame();
    });

    expect(frame.style.left).not.toBe(before.left);
    expect(frame.style.top).not.toBe(before.top);

    await act(async () => {
      dispatchMouse(window, "mouseup", 355, 765);
    });
  });

  it("gives a moving screen's iframes their own layer until the drag ends", async () => {
    const { frame } = await renderSelectedFrame();
    const iframe = frame.appendChild(document.createElement("iframe"));
    const dragSurface = container.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    )!;
    const leftBefore = frame.style.left;

    await act(async () => {
      dispatchMouse(dragSurface, "mousedown", 320, 740);
    });
    expect(iframe.style.willChange).toBe("");

    await act(async () => {
      dispatchMouse(window, "mousemove", 355, 765);
      await nextAnimationFrame();
    });
    expect(frame.style.left).not.toBe(leftBefore);
    expect(iframe.style.willChange).toBe("transform");

    await act(async () => {
      dispatchMouse(window, "mouseup", 355, 765);
    });
    expect(iframe.style.willChange).toBe("");
  });

  it.each([
    "[data-frame-drag-surface]",
    "[data-frame-label]",
    "[data-screen-card]",
  ])("constrains a Shift-started screen drag from %s", async (selector) => {
    const { frame } = await renderSelectedFrame();
    const target = container.querySelector<HTMLElement>(selector)!;
    const before = { left: frame.style.left, top: frame.style.top };

    await act(async () => {
      dispatchMouse(target, "mousedown", 320, 400, { shiftKey: true });
      dispatchMouse(window, "mousemove", 355, 405, { shiftKey: true });
      await nextAnimationFrame();
      dispatchMouse(window, "mouseup", 355, 405, { shiftKey: true });
      dispatchMouse(target, "click", 355, 405, { shiftKey: true });
    });

    expect(Number.parseFloat(frame.style.left)).toBeGreaterThan(
      Number.parseFloat(before.left),
    );
    expect(frame.style.top).toBe(before.top);
    expect(
      container.querySelector("[data-frame-selection-box]"),
    ).not.toBeNull();
  });

  it.each([
    "[data-frame-drag-surface]",
    "[data-frame-label]",
    "[data-screen-card]",
  ])(
    "preserves Shift-click deselection without moving from %s",
    async (selector) => {
      const { onGeometryChange } = await renderSelectedFrame();
      const target = container.querySelector<HTMLElement>(selector)!;

      await act(async () => {
        dispatchMouse(target, "mousedown", 320, 400, { shiftKey: true });
        dispatchMouse(window, "mouseup", 320, 400, { shiftKey: true });
        dispatchMouse(target, "click", 320, 400, { shiftKey: true });
      });

      expect(onGeometryChange).toHaveBeenLastCalledWith({
        "screen-a": { x: 0, y: 0, width: 320, height: 640 },
      });
      expect(container.querySelector("[data-frame-selection-box]")).toBeNull();
    },
  );

  it("arms a shift+drag on a screen frame and constrains it to the dominant axis", async () => {
    const { frame } = await renderSelectedFrame();
    const dragSurface = container.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    );
    expect(dragSurface).not.toBeNull();
    const before = { left: frame.style.left, top: frame.style.top };

    await act(async () => {
      dispatchMouseShift(dragSurface!, "mousedown", 320, 740);
      dispatchMouseShift(window, "mousemove", 400, 750);
      await nextAnimationFrame();
    });

    expect(frame.style.left).not.toBe(before.left);
    expect(frame.style.top).toBe(before.top);

    await act(async () => {
      dispatchMouseShift(window, "mouseup", 400, 750);
    });
  });

  it("toggles an already-selected screen out of the selection on a no-move Shift+click via the drag surface", async () => {
    await renderSelectedFrame();
    const dragSurface = container.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    );
    expect(dragSurface).not.toBeNull();
    expect(
      container.querySelector("[data-frame-selection-box]"),
    ).not.toBeNull();

    await act(async () => {
      dispatchMouseShift(dragSurface!, "mousedown", 320, 740);
      dispatchMouseShift(window, "mouseup", 320, 740);
    });

    expect(container.querySelector("[data-frame-selection-box]")).toBeNull();
  });

  it("does not repick the unchanged primary when Shift removes a secondary Screen", async () => {
    const onPick = vi.fn();
    await act(async () => {
      root.render(<MultiSelectionHarness onPick={onPick} />);
    });
    const secondaryCard = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-b"] [data-screen-card]',
    );
    expect(secondaryCard).not.toBeNull();

    await act(async () => {
      dispatchMouse(secondaryCard!, "click", 500, 300, { shiftKey: true });
    });

    expect(onPick).not.toHaveBeenCalled();
    expect(
      container.querySelector("[data-selected-screen-ids]")?.textContent,
    ).toBe("screen-a");
  });

  it("selects the clicked group member when the pointer does not move", async () => {
    const onPick = vi.fn();
    await act(async () => {
      root.render(<MultiSelectionHarness onPick={onPick} />);
    });
    const world = container.querySelector<HTMLElement>(
      "[data-multi-screen-canvas-world]",
    );
    const surface = container.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    );
    const transform = world?.style.transform.match(
      /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([-\d.]+)\)/,
    );
    if (!transform || !surface) throw new Error("Missing group drag surface");
    const [, panX, panY, scale] = transform;
    const x = Number(panX) + (SURFACE_PADDING + 580) * Number(scale);
    const y = Number(panY) + (SURFACE_PADDING + 320) * Number(scale);
    await act(async () => {
      dispatchMouse(surface, "mousedown", x, y);
      dispatchMouse(window, "mouseup", x, y);
    });

    // oracle-change: the group drag anchor is not the clicked member.
    expect(onPick).toHaveBeenLastCalledWith("screen-b");
    expect(
      container.querySelector("[data-selected-screen-ids]")?.textContent,
    ).toBe("screen-b");
  });

  it("drags every screen in a multi-selection from the group outline", async () => {
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
            },
            {
              id: "screen-b",
              filename: "screen-b.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          selection={{ selectedScreenIds: ["screen-a", "screen-b"] }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
              "screen-b": { x: 420, y: 100, width: 320, height: 640 },
            },
          }}
          onPick={() => {}}
        />,
      );
    });
    const frameA = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"]',
    );
    const frameB = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-b"]',
    );
    const dragSurface = container.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    );
    expect(frameA).not.toBeNull();
    expect(frameB).not.toBeNull();
    expect(dragSurface).not.toBeNull();
    const beforeA = { left: frameA!.style.left, top: frameA!.style.top };
    const beforeB = { left: frameB!.style.left, top: frameB!.style.top };

    await act(async () => {
      dispatchMouse(dragSurface!, "mousedown", 450, 450);
      dispatchMouse(window, "mousemove", 490, 480);
      await nextAnimationFrame();
    });

    const deltaA = {
      x:
        Number.parseFloat(frameA!.style.left) - Number.parseFloat(beforeA.left),
      y: Number.parseFloat(frameA!.style.top) - Number.parseFloat(beforeA.top),
    };
    const deltaB = {
      x:
        Number.parseFloat(frameB!.style.left) - Number.parseFloat(beforeB.left),
      y: Number.parseFloat(frameB!.style.top) - Number.parseFloat(beforeB.top),
    };
    expect(deltaA.x).not.toBe(0);
    expect(deltaA.y).not.toBe(0);
    expect(deltaB.x).toBeCloseTo(deltaA.x);
    expect(deltaB.y).toBeCloseTo(deltaA.y);

    await act(async () => {
      dispatchMouse(window, "mouseup", 490, 480);
    });
  });

  it("leaves Cmd+D for the layer hotkey when no frame is selected", async () => {
    const onDuplicate = vi.fn();
    const rendered = (selectedScreenIds: string[]) => (
      <MultiScreenCanvas
        screens={[
          {
            id: "screen-a",
            filename: "screen-a.html",
            content: "<!doctype html><html><body></body></html>",
          },
        ]}
        zoom={100}
        creation={{ activeTool: "move" }}
        selection={{ selectedScreenIds }}
        geometry={{
          geometryById: { "screen-a": { x: 0, y: 0, width: 320, height: 640 } },
        }}
        onDuplicate={onDuplicate}
        onPick={() => {}}
      />
    );
    const pressDuplicate = () => {
      const event = new KeyboardEvent("keydown", {
        key: "d",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      });
      window.dispatchEvent(event);
      return event;
    };

    await act(async () => {
      root.render(rendered([]));
    });
    let event = await act(async () => pressDuplicate());
    expect(event.defaultPrevented).toBe(false);
    expect(onDuplicate).not.toHaveBeenCalled();

    await act(async () => {
      root.render(rendered(["screen-a"]));
    });
    event = await act(async () => pressDuplicate());
    expect(event.defaultPrevented).toBe(true);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onDuplicate.mock.calls[0]![0]).toBe("screen-a");
    expect(onDuplicate.mock.calls[0]![1].mode).toBe("cmd-d");
  });

  it("duplicates a multi-selection on Cmd+D as one selected batch", async () => {
    const duplicateResolvers: Array<() => void> = [];
    const onDuplicate = vi.fn(
      (id: string, _request: DuplicateRequest) =>
        new Promise<string>((resolve) => {
          duplicateResolvers.push(() => resolve(`duplicate-${id}`));
        }),
    );
    const onSelectionChange = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
            },
            {
              id: "screen-b",
              filename: "screen-b.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          selection={{
            selectedScreenIds: ["screen-a", "screen-b"],
            onSelectionChange,
          }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
              "screen-b": { x: 420, y: 0, width: 320, height: 640 },
            },
          }}
          onDuplicate={onDuplicate}
          onPick={() => {}}
        />,
      );
    });

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "d",
          metaKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(onDuplicate).toHaveBeenCalledTimes(2);
    expect(onDuplicate.mock.calls[0]![1].mode).toBe("cmd-d");
    expect(onDuplicate.mock.calls[0]![1].canvasFrameGeometryById).toMatchObject(
      {
        "screen-a": { x: 0, y: 0, width: 320, height: 640 },
        "screen-b": { x: 420, y: 0, width: 320, height: 640 },
      },
    );
    expect(
      new Set(
        onDuplicate.mock.calls.map(([, request]) => request.historyBatchId),
      ).size,
    ).toBe(1);

    await act(async () => {
      duplicateResolvers.forEach((resolve) => resolve());
      await Promise.resolve();
    });

    expect(onSelectionChange).toHaveBeenLastCalledWith([
      "duplicate-screen-a",
      "duplicate-screen-b",
    ]);
  });

  it("copies a selected frame on alt-drag from its selection outline instead of moving it", async () => {
    const onDuplicate = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          selection={{ selectedScreenIds: ["screen-a"] }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
            },
          }}
          onDuplicate={onDuplicate}
          onPick={() => {}}
        />,
      );
    });
    const frame = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"]',
    );
    const dragSurface = container.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    );
    expect(frame).not.toBeNull();
    expect(dragSurface).not.toBeNull();
    const before = { left: frame!.style.left, top: frame!.style.top };

    await act(async () => {
      dispatchMouseAlt(dragSurface!, "mousedown", 320, 400);
      dispatchMouseAlt(window, "mousemove", 400, 460);
      await nextAnimationFrame();
      dispatchMouseAlt(window, "mouseup", 400, 460);
    });

    expect(frame!.style.left).toBe(before.left);
    expect(frame!.style.top).toBe(before.top);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    const [duplicatedId, request] = onDuplicate.mock.calls[0]!;
    expect(duplicatedId).toBe("screen-a");
    expect(request.mode).toBe("alt-drag");
    expect(request.canvasPosition.x).toBeGreaterThan(0);
    expect(request.canvasPosition.y).toBeGreaterThan(0);
  });

  it("copies every frame in a multi-selection on alt-drag, keeping their relative layout", async () => {
    const duplicateResolvers: Array<(id: string) => void> = [];
    const onDuplicate = vi.fn(
      (id: string, _request: DuplicateRequest) =>
        new Promise<string>((resolve) => {
          duplicateResolvers.push(() => resolve(`duplicate-${id}`));
        }),
    );
    const onSelectionChange = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
            },
            {
              id: "screen-b",
              filename: "screen-b.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          selection={{
            selectedScreenIds: ["screen-a", "screen-b"],
            onSelectionChange,
          }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
              "screen-b": { x: 420, y: 100, width: 320, height: 640 },
            },
          }}
          onDuplicate={onDuplicate}
          onPick={() => {}}
        />,
      );
    });
    const frameA = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"]',
    );
    const dragSurface = container.querySelector<HTMLElement>(
      "[data-frame-drag-surface]",
    );
    expect(frameA).not.toBeNull();
    expect(dragSurface).not.toBeNull();
    const beforeA = { left: frameA!.style.left, top: frameA!.style.top };

    await act(async () => {
      dispatchMouseAlt(dragSurface!, "mousedown", 450, 450);
      dispatchMouseAlt(window, "mousemove", 490, 480);
      await nextAnimationFrame();
      dispatchMouseAlt(window, "mouseup", 490, 480);
    });

    expect(frameA!.style.left).toBe(beforeA.left);
    expect(frameA!.style.top).toBe(beforeA.top);
    expect(onDuplicate).toHaveBeenCalledTimes(2);
    const placed = new Map<string, { x: number; y: number }>(
      onDuplicate.mock.calls.map(([duplicatedId, request]) => [
        duplicatedId,
        request.canvasPosition,
      ]),
    );
    const placedA = placed.get("screen-a")!;
    const placedB = placed.get("screen-b")!;
    expect(placedA.x).toBeGreaterThan(0);
    expect(placedB.x - placedA.x).toBeCloseTo(420);
    expect(placedB.y - placedA.y).toBeCloseTo(100);

    await act(async () => {
      duplicateResolvers.forEach((resolve) => resolve("done"));
      await Promise.resolve();
    });
    expect(onSelectionChange).toHaveBeenLastCalledWith([
      "duplicate-screen-a",
      "duplicate-screen-b",
    ]);
  });

  it("keeps pending review discoverable in constant-size frame chrome", async () => {
    const onReviewPendingScreen = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-review",
              filename: "review.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={25}
          activeId="screen-review"
          review={{
            pendingReviewScreenIds: new Set(["screen-review"]),
            onReviewPendingScreen,
          }}
          geometry={{
            geometryById: {
              "screen-review": { x: 0, y: 0, width: 320, height: 640 },
            },
          }}
          onPick={() => {}}
        />,
      );
    });

    const badge = container.querySelector<HTMLButtonElement>(
      "[data-node-rewrite-review-badge]",
    );
    expect(badge?.textContent).toContain(
      "designEditor.nodeRewrite.reviewCandidate",
    );
    expect(
      badge?.closest<HTMLElement>("[data-frame-label]")?.style.transform,
    ).toContain("scale(var(--an-chrome-scale, 4))");
    await act(async () => badge?.click());
    expect(onReviewPendingScreen).toHaveBeenCalledWith("screen-review");
  });

  it("does not render focus buttons on screens or breakpoint previews", async () => {
    const { frame } = await renderSelectedFrame(240, true, vi.fn(), [390, 768]);
    expect(frame.querySelectorAll("[data-frame-full-view]")).toHaveLength(0);
    expect(frame.querySelectorAll("[data-breakpoint-frame]")).toHaveLength(2);
    expect(frame.querySelector("[data-frame-title]")).not.toBeNull();
  });

  it("keeps double-clicking the screen label as an edit path", async () => {
    const onEdit = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          selection={{ selectedScreenIds: ["screen-a"] }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 640 },
            },
          }}
          onPick={() => {}}
          onEdit={onEdit}
        />,
      );
    });

    const screenTitle =
      container.querySelector<HTMLElement>("[data-frame-title]");
    expect(screenTitle).not.toBeNull();
    await act(async () => {
      screenTitle?.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true, detail: 2 }),
      );
    });

    expect(onEdit).toHaveBeenCalled();
  });

  it("hides narrow breakpoint width suffixes without truncating the device label", async () => {
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
              breakpointWidths: [390, 768],
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          metadataById={{ "screen-a": { width: 1280, height: 640 } }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 160 },
            },
          }}
          onPick={() => {}}
        />,
      );
    });

    const breakpointFrames = container.querySelectorAll<HTMLElement>(
      "[data-breakpoint-frame]",
    );
    expect(breakpointFrames).toHaveLength(2);
    expect(
      breakpointFrames[0]?.querySelector("[data-breakpoint-width]"),
    ).toBeNull();
    expect(
      breakpointFrames[1]?.querySelector("[data-breakpoint-width]"),
    ).not.toBeNull();
    expect(
      breakpointFrames[0]?.querySelector("[data-frame-title]")?.textContent,
    ).toBe("Mobile");
  });

  it("keeps breakpoint labels within their frames at low canvas zoom", async () => {
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
              breakpointWidths: [390],
            },
          ]}
          zoom={13}
          creation={{ activeTool: "move" }}
          metadataById={{ "screen-a": { width: 1280, height: 640 } }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 1280, height: 640 },
            },
          }}
          onPick={() => {}}
        />,
      );
    });

    const breakpointFrame = container.querySelector<HTMLElement>(
      "[data-breakpoint-frame]",
    );
    const label =
      breakpointFrame?.querySelector<HTMLElement>("[data-frame-label]");
    expect(breakpointFrame).not.toBeNull();
    expect(label).not.toBeNull();
    expect(
      label!.style.getPropertyValue("--an-breakpoint-label-max-width"),
    ).toContain("100% / var(--an-chrome-scale");
    expect(label!.className).toContain(
      "w-[var(--an-breakpoint-label-max-width)]",
    );
    expect(label!.style.visibility).toBe("hidden");
    expect(
      breakpointFrame?.querySelector("[data-breakpoint-width]"),
    ).toBeNull();
  });

  it("does not visually nudge a draft for pointer jitter below the drag threshold", async () => {
    const surface = await renderHarness("rect");
    const draft = await createSelectedDraft(surface);
    const before = { left: draft.style.left, top: draft.style.top };

    await act(async () => {
      dispatchMouse(draft, "mousedown", 320, 320);
      dispatchMouse(window, "mousemove", 321, 321);
      dispatchMouse(window, "mouseup", 321, 321);
    });

    expect(draft.style.left).toBe(before.left);
    expect(draft.style.top).toBe(before.top);
  });

  it("does not resize a draft for pointer jitter below the drag threshold", async () => {
    const surface = await renderHarness("rect");
    await createSelectedDraft(surface);
    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    const resizeHandle = selectionBox?.querySelector<HTMLElement>(
      '[data-resize-handle="se"]',
    );
    expect(selectionBox).not.toBeNull();
    expect(resizeHandle).not.toBeNull();
    const before = {
      width: selectionBox!.style.width,
      height: selectionBox!.style.height,
    };

    await act(async () => {
      dispatchMouse(resizeHandle!, "mousedown", 400, 400);
      dispatchMouse(window, "mousemove", 401, 401);
      dispatchMouse(window, "mouseup", 401, 401);
    });

    expect(selectionBox!.style.width).toBe(before.width);
    expect(selectionBox!.style.height).toBe(before.height);
  });

  it("resizes a draft's DOM imperatively and restores it when Escape cancels the drag", async () => {
    const surface = await renderHarness("rect");
    const draft = await createSelectedDraft(surface);
    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    const resizeHandle = selectionBox?.querySelector<HTMLElement>(
      '[data-resize-handle="se"]',
    );
    expect(selectionBox).not.toBeNull();
    expect(resizeHandle).not.toBeNull();
    const before = {
      draftWidth: draft.style.width,
      draftHeight: draft.style.height,
      boxWidth: selectionBox!.style.width,
      boxHeight: selectionBox!.style.height,
    };

    await act(async () => {
      dispatchMouse(resizeHandle!, "mousedown", 400, 400);
      dispatchMouse(window, "mousemove", 450, 450);
      await nextAnimationFrame();
    });
    expect(draft.style.width).not.toBe(before.draftWidth);
    expect(draft.style.height).not.toBe(before.draftHeight);
    expect(selectionBox!.style.width).not.toBe(before.boxWidth);
    expect(selectionBox!.style.height).not.toBe(before.boxHeight);

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(draft.style.width).toBe(before.draftWidth);
    expect(draft.style.height).toBe(before.draftHeight);
    expect(selectionBox!.style.width).toBe(before.boxWidth);
    expect(selectionBox!.style.height).toBe(before.boxHeight);
  });

  it.each(["release", "Escape", "unmount"])(
    "portals transform feedback at viewport coordinates and removes it on %s",
    async (cleanup) => {
      rectSpy.mockReturnValue({
        x: 160,
        y: 80,
        top: 80,
        right: 960,
        bottom: 680,
        left: 160,
        width: 800,
        height: 600,
        toJSON: () => ({}),
      });
      const surface = await renderHarness("rect");
      const draft = await createSelectedDraft(surface);
      const resizeHandle = container.querySelector<HTMLElement>(
        '[data-frame-selection-box] [data-resize-handle="se"]',
      );
      expect(resizeHandle).not.toBeNull();
      expect(surface.style.contain).toBe("layout paint");
      const beforeWidth = draft.style.width;

      await act(async () => {
        dispatchMouse(resizeHandle!, "mousedown", 400, 400);
        dispatchMouse(window, "mousemove", 450, 450);
        await nextAnimationFrame();
      });

      const badge = document.querySelector<HTMLElement>(
        "[data-transform-badge]",
      );
      expect(draft.style.width).not.toBe(beforeWidth);
      expect(badge).not.toBeNull();
      expect(badge!.parentElement).toBe(document.body);
      expect(surface.contains(badge)).toBe(false);
      expect(badge?.style.left).toBe("462px");
      expect(badge?.style.top).toBe("462px");
      expect(badge?.classList.contains("fixed")).toBe(true);
      expect(badge?.classList.contains("bg-surface-app/95")).toBe(true);
      expect(badge?.classList.contains("text-fg")).toBe(true);
      expect(badge!.textContent).toBe(
        `${Math.round(Number.parseFloat(draft.style.width))} x ${Math.round(Number.parseFloat(draft.style.height))}`,
      );

      await act(async () => {
        if (cleanup === "release") {
          dispatchMouse(window, "mouseup", 450, 450);
        } else if (cleanup === "Escape") {
          window.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Escape",
              bubbles: true,
              cancelable: true,
            }),
          );
        } else {
          root.render(null);
        }
      });
      expect(document.querySelector("[data-transform-badge]")).toBeNull();
      expect(badge!.isConnected).toBe(false);
    },
  );

  it("does not deselect an already-selected frame for shift-marquee jitter below the drag threshold", async () => {
    await renderSelectedFrame();
    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
    expect(surface).not.toBeNull();
    expect(
      container.querySelector("[data-frame-selection-box]"),
    ).not.toBeNull();

    const worldLayer = surface!.firstElementChild as HTMLElement;
    const transformMatch = worldLayer.style.transform.match(
      /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([\d.]+)\)/,
    );
    expect(transformMatch).not.toBeNull();
    const [, panXStr, panYStr, scaleStr] = transformMatch!;
    const panX = Number.parseFloat(panXStr);
    const panY = Number.parseFloat(panYStr);
    const scale = Number.parseFloat(scaleStr);
    const clientPointForCanvas = (canvasX: number, canvasY: number) => ({
      clientX: panX + (SURFACE_PADDING + canvasX) * scale,
      clientY: panY + (SURFACE_PADDING + canvasY) * scale,
    });

    const origin = clientPointForCanvas(321, 300);
    const jittered = clientPointForCanvas(319, 300);

    await act(async () => {
      dispatchMouseShift(surface!, "mousedown", origin.clientX, origin.clientY);
      dispatchMouseShift(
        window,
        "mousemove",
        jittered.clientX,
        jittered.clientY,
      );
      dispatchMouseShift(window, "mouseup", jittered.clientX, jittered.clientY);
    });

    expect(
      container.querySelector("[data-frame-selection-box]"),
    ).not.toBeNull();
  });

  it.each([
    {
      rotation: 0,
      partial: [340, -100, 300, 40] as const,
      full: [-40, -100, 360, 700] as const,
    },
    {
      rotation: 90,
      partial: [-40, -100, 360, 700] as const,
      full: [-200, 130, 550, 520] as const,
    },
  ])("requires full enclosure at $rotation degrees", async (scenario) => {
    const { rotation, partial, full } = scenario;
    await renderSelectedFrame(320, false, undefined, [], rotation);
    const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
    expect(surface).not.toBeNull();
    expect(container.querySelector("[data-frame-selection-box]")).toBeNull();

    const worldLayer = surface!.firstElementChild as HTMLElement;
    const transformMatch = worldLayer.style.transform.match(
      /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([\d.]+)\)/,
    );
    expect(transformMatch).not.toBeNull();
    const [, panXStr, panYStr, scaleStr] = transformMatch!;
    const panX = Number.parseFloat(panXStr);
    const panY = Number.parseFloat(panYStr);
    const scale = Number.parseFloat(scaleStr);
    const clientPointForCanvas = (canvasX: number, canvasY: number) => ({
      clientX: panX + (SURFACE_PADDING + canvasX) * scale,
      clientY: panY + (SURFACE_PADDING + canvasY) * scale,
    });

    const partialOrigin = clientPointForCanvas(partial[0], partial[1]);
    const partialEnd = clientPointForCanvas(partial[2], partial[3]);
    await act(async () => {
      dispatchMouse(
        surface!,
        "mousedown",
        partialOrigin.clientX,
        partialOrigin.clientY,
      );
      dispatchMouse(
        window,
        "mousemove",
        partialEnd.clientX,
        partialEnd.clientY,
      );
      dispatchMouse(window, "mouseup", partialEnd.clientX, partialEnd.clientY);
    });
    expect(
      container.querySelector("[data-frame-selection-box]"),
      "a marquee that only clips the screen's edge must not select it",
    ).toBeNull();

    const fullOrigin = clientPointForCanvas(full[0], full[1]);
    const fullEnd = clientPointForCanvas(full[2], full[3]);
    await act(async () => {
      dispatchMouse(
        surface!,
        "mousedown",
        fullOrigin.clientX,
        fullOrigin.clientY,
      );
      dispatchMouse(window, "mousemove", fullEnd.clientX, fullEnd.clientY);
      dispatchMouse(window, "mouseup", fullEnd.clientX, fullEnd.clientY);
    });
    expect(
      container.querySelector("[data-frame-selection-box]"),
      "fully enclosing the screen with the marquee must select it",
    ).not.toBeNull();
  });

  it("restores direct-DOM draft movement when Escape cancels the drag", async () => {
    const surface = await renderHarness("rect");
    const draft = await createSelectedDraft(surface);
    const before = { left: draft.style.left, top: draft.style.top };

    await act(async () => {
      dispatchMouse(draft, "mousedown", 320, 320);
      dispatchMouse(window, "mousemove", 350, 345);
      await nextAnimationFrame();
    });
    expect(draft.style.left).not.toBe(before.left);
    expect(draft.style.top).not.toBe(before.top);

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(draft.style.left).toBe(before.left);
    expect(draft.style.top).toBe(before.top);
  });

  it("restores direct-DOM frame movement when Escape cancels the drag", async () => {
    const { frame, label } = await renderSelectedFrame();
    const before = { left: frame.style.left, top: frame.style.top };

    await act(async () => {
      dispatchMouse(label, "mousedown", 320, 100);
      dispatchMouse(window, "mousemove", 355, 125);
      await nextAnimationFrame();
    });
    expect(frame.style.left).not.toBe(before.left);
    expect(frame.style.top).not.toBe(before.top);

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(frame.style.left).toBe(before.left);
    expect(frame.style.top).toBe(before.top);
  });

  it("rotates a frame's DOM imperatively and restores it when Escape cancels the drag", async () => {
    const { frame } = await renderSelectedFrame();
    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    const rotateHandle = selectionBox?.querySelector<HTMLElement>(
      "[data-rotate-handle]",
    );
    expect(selectionBox).not.toBeNull();
    expect(rotateHandle).not.toBeNull();
    const before = {
      frameTransform: frame.style.transform,
      boxTransform: selectionBox!.style.transform,
    };

    await act(async () => {
      dispatchMouse(rotateHandle!, "mousedown", 500, 100);
      dispatchMouse(window, "mousemove", 560, 100);
      await nextAnimationFrame();
    });
    expect(frame.style.transform).not.toBe(before.frameTransform);
    expect(selectionBox!.style.transform).not.toBe(before.boxTransform);

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(frame.style.transform).toBe(before.frameTransform);
    expect(selectionBox!.style.transform).toBe(before.boxTransform);
  });

  it("commits the rotated frame geometry on mouseup", async () => {
    const onGeometryCommit = vi.fn();
    await renderSelectedFrame(320, true, onGeometryCommit);
    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    const rotateHandle = selectionBox?.querySelector<HTMLElement>(
      "[data-rotate-handle]",
    );
    expect(rotateHandle).not.toBeNull();

    await act(async () => {
      dispatchMouse(rotateHandle!, "mousedown", 500, 100);
      dispatchMouse(window, "mousemove", 560, 100);
      await nextAnimationFrame();
      dispatchMouse(window, "mouseup", 560, 100);
    });

    expect(onGeometryCommit).toHaveBeenCalledTimes(1);
    expect(
      onGeometryCommit.mock.calls[0]?.[0]?.["screen-a"]?.rotation ?? 0,
    ).toBe(0);
    expect(
      onGeometryCommit.mock.calls[0]?.[1]?.["screen-a"]?.rotation,
    ).not.toBe(0);
  });

  it("disables only the focused screen's resize handles in Interact", async () => {
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            { id: "screen-a", filename: "screen-a.html", content: "" },
            { id: "screen-b", filename: "screen-b.html", content: "" },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          selection={{ selectedScreenIds: ["screen-a"] }}
          interactScreenId="screen-a"
          focusedInteractViewport={{ width: 390, height: 844 }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 390, height: 844 },
              "screen-b": { x: 500, y: 0, width: 390, height: 844 },
            },
          }}
          onPick={() => {}}
        />,
      );
    });

    const focusedFrame = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"]',
    );
    const otherFrame = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-b"]',
    );
    expect(focusedFrame).not.toBeNull();
    expect(otherFrame).not.toBeNull();
    expect(focusedFrame!.querySelector("[data-resize-handle]")).toBeNull();
    expect(
      container.querySelector(
        "[data-frame-selection-box] [data-resize-handle]",
      ),
    ).toBeNull();
    expect(otherFrame!.querySelector("[data-resize-handle]")).not.toBeNull();
  });

  it("uses the focused device viewport for near-matching aspect ratios", async () => {
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body>Preview</body></html>",
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          interactMode
          interactScreenId="screen-a"
          focusedInteractViewport={{ width: 402, height: 874 }}
          metadataById={{
            "screen-a": { width: 390, height: 844 },
          }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 390, height: 844 },
            },
          }}
          onPick={() => {}}
        />,
      );
    });

    const iframe = container.querySelector<HTMLIFrameElement>(
      'iframe[data-screen-iframe-id="screen-a"]',
    );
    expect(iframe).not.toBeNull();
    expect(iframe!.style.width).toBe("402px");
    expect(iframe!.style.height).toBe("874px");
    expect(iframe!.style.transform).toBe("");
  });

  function pointer(target: EventTarget, type: string, x: number, id = 5) {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        pointerType: "pen",
        isPrimary: id === 5,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientX: x,
        clientY: 400,
      }),
    );
  }

  it.each(["pointercancel", "lostpointercapture", "pointerdown", "blur"])(
    "rolls back a pen resize on %s without committing late events",
    async (interrupt) => {
      const { frame, onGeometryCommit } = await renderSelectedFrame();
      const edge = container.querySelector<HTMLElement>(
        '[data-frame-selection-box] [data-resize-handle="e"]',
      );
      if (!edge) throw new Error("Missing frame control");
      const before = frame.style.width;
      await act(async () => {
        pointer(edge, "pointerdown", 400);
        pointer(window, "pointermove", 455);
        await nextAnimationFrame();
      });
      expect(frame.style.width).not.toBe(before);
      await act(async () => {
        pointer(window, "pointermove", 470);
        if (interrupt === "blur") window.dispatchEvent(new Event("blur"));
        else
          pointer(window, interrupt, 470, interrupt === "pointerdown" ? 9 : 5);
        pointer(window, "pointerup", 480);
        await nextAnimationFrame();
      });
      expect(frame.style.width).toBe(before);
      expect(onGeometryCommit).not.toHaveBeenCalled();
    },
  );

  it("commits a pen resize only for the initiating pointer, using the final position", async () => {
    const { frame, onGeometryCommit } = await renderSelectedFrame();
    const corner = container.querySelector<HTMLElement>(
      '[data-frame-selection-box] [data-resize-handle="se"]',
    );
    if (!corner) throw new Error("Missing frame control");
    await act(async () => {
      pointer(corner, "pointerdown", 400);
      pointer(window, "pointermove", 460, 9);
      pointer(window, "pointerup", 460, 9);
      await nextAnimationFrame();
    });
    expect(onGeometryCommit).not.toHaveBeenCalled();
    expect(frame.style.width).toBe("320px");
    await act(async () => {
      pointer(window, "pointermove", 420);
      pointer(window, "pointerup", 450);
      dispatchMouse(window, "mouseup", 500, 400);
    });
    expect(onGeometryCommit).toHaveBeenCalledTimes(1);
    expect(
      onGeometryCommit.mock.calls[0]?.[1]?.["screen-a"].width,
    ).toBeGreaterThan(365);
    expect(frame.style.width).toBe(
      `${onGeometryCommit.mock.calls[0]?.[1]?.["screen-a"].width}px`,
    );
  });

  it.each([
    ["[data-frame-label]", "left"],
    ["[data-frame-drag-surface]", "left"],
    ["[data-frame-selection-box] [data-rotate-handle]", "transform"],
  ] as const)("restores a canceled pen edit on %s", async (selector, style) => {
    const { frame, onGeometryCommit } = await renderSelectedFrame();
    const target = container.querySelector<HTMLElement>(selector);
    if (!target) throw new Error("Missing frame control");
    const before = frame.style[style];
    await act(async () => {
      pointer(target, "pointerdown", 400);
      pointer(window, "pointermove", 460);
      await nextAnimationFrame();
    });
    expect(frame.style[style]).not.toBe(before);
    await act(async () => {
      pointer(window, "pointercancel", 460);
      pointer(window, "pointerup", 480);
    });
    expect(frame.style[style]).toBe(before);
    expect(onGeometryCommit).not.toHaveBeenCalled();
  });

  it("abandons a mouse drag on blur instead of saving the preview", async () => {
    const { frame, label, onGeometryCommit } = await renderSelectedFrame();
    const before = frame.style.left;
    await act(async () => {
      dispatchMouse(label, "mousedown", 320, 100);
      dispatchMouse(window, "mousemove", 360, 130);
      await nextAnimationFrame();
    });
    expect(frame.style.left).not.toBe(before);
    await act(async () => window.dispatchEvent(new Event("blur")));
    expect(frame.style.left).toBe(before);
    expect(onGeometryCommit).not.toHaveBeenCalled();
  });

  it("resizes a frame and restores it when Escape cancels the drag", async () => {
    const { frame } = await renderSelectedFrame();
    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    const resizeHandle = selectionBox?.querySelector<HTMLElement>(
      '[data-resize-handle="se"]',
    );
    expect(selectionBox).not.toBeNull();
    expect(resizeHandle).not.toBeNull();
    const screenCard = frame.querySelector<HTMLElement>("[data-screen-card]");
    expect(screenCard).not.toBeNull();
    const before = {
      frameLeft: frame.style.left,
      frameWidth: frame.style.width,
      cardWidth: screenCard!.style.width,
      cardHeight: screenCard!.style.height,
      boxWidth: selectionBox!.style.width,
      boxHeight: selectionBox!.style.height,
    };

    await act(async () => {
      dispatchMouse(resizeHandle!, "mousedown", 400, 400);
      dispatchMouse(window, "mousemove", 450, 450);
      await nextAnimationFrame();
    });
    expect(frame.style.width).not.toBe(before.frameWidth);
    expect(screenCard!.style.width).not.toBe(before.cardWidth);
    expect(screenCard!.style.height).not.toBe(before.cardHeight);
    expect(selectionBox!.style.width).not.toBe(before.boxWidth);
    expect(selectionBox!.style.height).not.toBe(before.boxHeight);

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(frame.style.left).toBe(before.frameLeft);
    expect(frame.style.width).toBe(before.frameWidth);
    expect(screenCard!.style.width).toBe(before.cardWidth);
    expect(screenCard!.style.height).toBe(before.cardHeight);
    expect(selectionBox!.style.width).toBe(before.boxWidth);
    expect(selectionBox!.style.height).toBe(before.boxHeight);
  });

  it("keeps content-fit height and breakpoint companions in sync during a side resize", async () => {
    const onGeometryChange = vi.fn();
    const onGeometryCommit = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
              breakpointWidths: [390],
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          selection={{ selectedScreenIds: ["screen-a"] }}
          metadataById={{ "screen-a": { width: 1440, height: 900 } }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 200 },
            },
            onGeometryChange,
            onGeometryCommit,
          }}
          onPick={() => {}}
        />,
      );
    });

    const frame = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"]',
    );
    const primaryIframe = container.querySelector<HTMLIFrameElement>(
      'iframe[data-screen-iframe-id="screen-a"]',
    );
    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    const resizeHandle = selectionBox?.querySelector<HTMLElement>(
      '[data-resize-handle="e"]',
    );
    const screenCard = frame?.querySelector<HTMLElement>("[data-screen-card]");
    const breakpointFrame = container.querySelector<HTMLElement>(
      "[data-breakpoint-frame]",
    );
    expect(primaryIframe).not.toBeNull();
    expect(resizeHandle).not.toBeNull();
    expect(screenCard).not.toBeNull();
    expect(breakpointFrame).not.toBeNull();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native:content-size",
            width: 1440,
            height: 1200,
            viewportHeight: 900,
          },
          source: primaryIframe!.contentWindow,
        }),
      );
    });

    expect(screenCard!.style.height).toBe("1200px");
    expect(selectionBox!.style.height).toBe("1200px");
    const beforeCompanionLeft = breakpointFrame!.style.left;

    await act(async () => {
      dispatchMouse(resizeHandle!, "mousedown", 400, 400);
      dispatchMouse(window, "mousemove", 450, 400);
      await nextAnimationFrame();
    });

    expect(screenCard!.style.width).toBe("370px");
    expect(screenCard!.style.height).toBe("1200px");
    expect(selectionBox!.style.width).toBe("370px");
    expect(selectionBox!.style.height).toBe("1200px");
    expect(breakpointFrame!.style.left).not.toBe(beforeCompanionLeft);
    expect(onGeometryChange).not.toHaveBeenCalled();

    await act(async () => {
      dispatchMouse(window, "mouseup", 450, 400);
    });

    expect(onGeometryChange).toHaveBeenCalledTimes(1);
    expect(onGeometryCommit).toHaveBeenCalledTimes(1);
    expect(onGeometryCommit.mock.calls[0]?.[0]).toMatchObject({
      "screen-a": { width: 320, height: 200 },
    });
    expect(onGeometryCommit.mock.calls[0]?.[1]).toMatchObject({
      "screen-a": { width: 370, height: 200 },
    });
  });

  it("keeps the height a Shift-locked side resize scales a content-fit screen to", async () => {
    const onGeometryChange = vi.fn();
    const onGeometryCommit = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
              breakpointWidths: [390],
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          selection={{ selectedScreenIds: ["screen-a"] }}
          metadataById={{ "screen-a": { width: 1440, height: 900 } }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 200 },
            },
            onGeometryChange,
            onGeometryCommit,
          }}
          onPick={() => {}}
        />,
      );
    });

    const frame = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"]',
    );
    const primaryIframe = container.querySelector<HTMLIFrameElement>(
      'iframe[data-screen-iframe-id="screen-a"]',
    );
    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    const resizeHandle = selectionBox?.querySelector<HTMLElement>(
      '[data-resize-handle="e"]',
    );
    const screenCard = frame?.querySelector<HTMLElement>("[data-screen-card]");
    const breakpointFrame = container.querySelector<HTMLElement>(
      "[data-breakpoint-frame]",
    );
    expect(primaryIframe).not.toBeNull();
    expect(resizeHandle).not.toBeNull();
    expect(screenCard).not.toBeNull();
    expect(breakpointFrame).not.toBeNull();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native:content-size",
            width: 1440,
            height: 1200,
            viewportHeight: 900,
          },
          source: primaryIframe!.contentWindow,
        }),
      );
    });

    expect(screenCard!.style.height).toBe("1200px");
    expect(selectionBox!.style.height).toBe("1200px");

    await act(async () => {
      dispatchMouse(resizeHandle!, "mousedown", 400, 400);
      dispatchMouse(window, "mousemove", 450, 400, { shiftKey: true });
      await nextAnimationFrame();
    });

    expect(onGeometryChange).not.toHaveBeenCalled();

    await act(async () => {
      dispatchMouse(window, "mouseup", 450, 400, { shiftKey: true });
    });

    expect(onGeometryChange).toHaveBeenCalledTimes(1);
    expect(onGeometryCommit).toHaveBeenCalledTimes(1);
    const committed = onGeometryCommit.mock.calls[0]?.[1]?.["screen-a"];
    expect(committed.width).toBe(370);
    expect(committed.height).toBeCloseTo((370 / 320) * 1200, 0);
  });

  it("saves a Hug screen's content height on a side resize", async () => {
    const onGeometryChange = vi.fn();
    const onGeometryCommit = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "screen-a",
              filename: "screen-a.html",
              content: "<!doctype html><html><body></body></html>",
              breakpointWidths: [390],
            },
          ]}
          zoom={100}
          creation={{ activeTool: "move" }}
          activeId="screen-a"
          selection={{ selectedScreenIds: ["screen-a"] }}
          metadataById={{
            "screen-a": { width: 1440, height: 900, heightMode: "hug" },
          }}
          geometry={{
            geometryById: {
              "screen-a": { x: 0, y: 0, width: 320, height: 200 },
            },
            onGeometryChange,
            onGeometryCommit,
          }}
          onPick={() => {}}
        />,
      );
    });

    const frame = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"]',
    );
    const primaryIframe = container.querySelector<HTMLIFrameElement>(
      'iframe[data-screen-iframe-id="screen-a"]',
    );
    const selectionBox = container.querySelector<HTMLElement>(
      "[data-frame-selection-box]",
    );
    const resizeHandle = selectionBox?.querySelector<HTMLElement>(
      '[data-resize-handle="e"]',
    );
    const screenCard = frame?.querySelector<HTMLElement>("[data-screen-card]");
    const breakpointFrame = container.querySelector<HTMLElement>(
      "[data-breakpoint-frame]",
    );
    expect(primaryIframe).not.toBeNull();
    expect(resizeHandle).not.toBeNull();
    expect(screenCard).not.toBeNull();
    expect(breakpointFrame).not.toBeNull();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native:content-size",
            width: 1440,
            height: 1200,
            naturalHeight: 1200,
            viewportHeight: 900,
          },
          source: primaryIframe!.contentWindow,
        }),
      );
    });

    expect(screenCard!.style.height).toBe("1200px");
    expect(selectionBox!.style.height).toBe("1200px");
    const beforeCompanionLeft = breakpointFrame!.style.left;

    await act(async () => {
      dispatchMouse(resizeHandle!, "mousedown", 400, 400);
      dispatchMouse(window, "mousemove", 450, 400);
      await nextAnimationFrame();
    });

    expect(screenCard!.style.width).toBe("370px");
    expect(screenCard!.style.height).toBe("1200px");
    expect(selectionBox!.style.width).toBe("370px");
    expect(selectionBox!.style.height).toBe("1200px");
    expect(breakpointFrame!.style.left).not.toBe(beforeCompanionLeft);
    expect(onGeometryChange).not.toHaveBeenCalled();

    await act(async () => {
      dispatchMouse(window, "mouseup", 450, 400);
    });

    expect(onGeometryChange).toHaveBeenCalledTimes(1);
    expect(onGeometryCommit).toHaveBeenCalledTimes(1);
    expect(onGeometryCommit.mock.calls[0]?.[1]).toMatchObject({
      "screen-a": { width: 370, height: 1200 },
    });
  });

  it("moves the alt-drag duplicate ghost imperatively on every tick and unmounts it on release", async () => {
    const { label } = await renderSelectedFrame();

    await act(async () => {
      dispatchMouseAlt(label, "mousedown", 320, 100);
    });
    const ghost = container.querySelector<HTMLElement>(
      "[data-duplicate-preview-ghost]",
    );
    expect(ghost).not.toBeNull();
    const afterMount = { left: ghost!.style.left, top: ghost!.style.top };

    await act(async () => {
      dispatchMouseAlt(window, "mousemove", 400, 160);
      await nextAnimationFrame();
    });
    const afterFirstMove = { left: ghost!.style.left, top: ghost!.style.top };
    expect(afterFirstMove.left).not.toBe(afterMount.left);
    expect(afterFirstMove.top).not.toBe(afterMount.top);

    await act(async () => {
      dispatchMouseAlt(window, "mousemove", 430, 190);
      await nextAnimationFrame();
    });
    const afterSecondMove = { left: ghost!.style.left, top: ghost!.style.top };
    expect(afterSecondMove.left).not.toBe(afterFirstMove.left);
    expect(afterSecondMove.top).not.toBe(afterFirstMove.top);

    await act(async () => {
      dispatchMouseAlt(window, "mouseup", 430, 190);
    });
    expect(
      container.querySelector("[data-duplicate-preview-ghost]"),
    ).toBeNull();
  });

  it("restores the camera origin when Escape cancels a mouse pan", async () => {
    const surface = await renderHarness("hand");
    const world = surface.querySelector<HTMLElement>(
      ":scope > .pointer-events-none.absolute",
    );
    expect(world).not.toBeNull();
    const originTransform = world!.style.transform;

    await act(async () => {
      dispatchMouse(surface, "mousedown", 200, 200);
      dispatchMouse(window, "mousemove", 260, 250);
      await nextAnimationFrame();
    });
    expect(world!.style.transform).not.toBe(originTransform);

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(world!.style.transform).toBe(originTransform);
  });

  it("routes selected live screen content to the canvas while Hand is active", async () => {
    const renderCanvas = async (activeTool: MultiScreenCanvasTool) => {
      await act(async () => {
        root.render(
          <MultiScreenCanvas
            screens={[
              {
                id: "screen-a",
                filename: "screen-a.html",
                content: "<!doctype html><html><body></body></html>",
              },
            ]}
            zoom={100}
            creation={{ activeTool }}
            activeId="screen-a"
            selection={{ selectedScreenIds: ["screen-a"] }}
            metadataById={{ "screen-a": { width: 320, height: 240 } }}
            geometry={{
              geometryById: {
                "screen-a": { x: 0, y: 0, width: 320, height: 240 },
              },
            }}
            renderScreenContent={() => (
              <iframe data-screen-iframe-id="screen-a" />
            )}
            onPick={() => {}}
          />,
        );
      });
    };

    await renderCanvas("move");
    const screenContent = container.querySelector<HTMLElement>(
      '[data-frame-id="screen-a"] [data-screen-content]',
    );
    expect(screenContent).not.toBeNull();
    expect(screenContent!.style.pointerEvents).toBe("auto");

    await renderCanvas("hand");

    expect(screenContent!.style.pointerEvents).toBe("none");
  });

  it("keeps locked screens visible but blocks canvas selection and dragging", async () => {
    const onPick = vi.fn();
    const onGeometryChange = vi.fn();
    const onGeometryCommit = vi.fn();
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "locked-screen",
              filename: "locked.html",
              content: "<!doctype html><html><body></body></html>",
            },
          ]}
          zoom={100}
          selection={{ selectedScreenIds: ["locked-screen"] }}
          lockedScreenIds={["locked-screen"]}
          geometry={{
            geometryById: {
              "locked-screen": { x: 40, y: 50, width: 320, height: 640 },
            },
            onGeometryChange,
            onGeometryCommit,
          }}
          renderScreenContent={() => <div data-test-live-screen-content />}
          onPick={onPick}
        />,
      );
    });

    const frame = container.querySelector<HTMLElement>(
      '[data-frame-id="locked-screen"]',
    );
    const label = frame?.querySelector<HTMLElement>("[data-frame-label]");
    expect(frame).not.toBeNull();
    expect(label).not.toBeNull();
    expect(container.querySelector("[data-frame-selection-box]")).toBeNull();
    expect(
      frame?.querySelector<HTMLElement>("[data-screen-content]")?.style
        .pointerEvents,
    ).toBe("none");
    onGeometryChange.mockClear();
    onGeometryCommit.mockClear();

    await act(async () => {
      label!.click();
      dispatchMouse(label!, "mousedown", 300, 120);
      dispatchMouse(window, "mousemove", 380, 180);
      await nextAnimationFrame();
      dispatchMouse(window, "mouseup", 380, 180);
    });

    expect(onPick).not.toHaveBeenCalled();
    expect(onGeometryChange).not.toHaveBeenCalled();
    expect(onGeometryCommit).not.toHaveBeenCalled();
  });

  it("does not render hidden screens and restores their persisted geometry when shown", async () => {
    const screens = [
      {
        id: "visible-screen",
        filename: "visible.html",
        content: "<!doctype html><html><body></body></html>",
      },
      {
        id: "hidden-screen",
        filename: "hidden.html",
        content: "<!doctype html><html><body></body></html>",
      },
    ];
    const geometryById = {
      "visible-screen": { x: 0, y: 0, width: 320, height: 640 },
      "hidden-screen": { x: 480, y: 90, width: 360, height: 720 },
    };

    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={screens}
          zoom={100}
          hiddenScreenIds={["hidden-screen"]}
          geometry={{ geometryById }}
          onPick={() => {}}
        />,
      );
    });
    expect(
      container.querySelector('[data-frame-id="visible-screen"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-frame-id="hidden-screen"]'),
    ).toBeNull();

    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={screens}
          zoom={100}
          hiddenScreenIds={[]}
          geometry={{ geometryById }}
          onPick={() => {}}
        />,
      );
    });
    const restored = container.querySelector<HTMLElement>(
      '[data-frame-id="hidden-screen"]',
    );
    expect(restored).not.toBeNull();
    const visible = container.querySelector<HTMLElement>(
      '[data-frame-id="visible-screen"]',
    );
    expect(visible).not.toBeNull();
    if (!visible || !restored) throw new Error("screens not rendered");
    expect(
      parseFloat(restored.style.left) - parseFloat(visible.style.left),
    ).toBeCloseTo(480, 6);
    expect(
      parseFloat(restored.style.top) - parseFloat(visible.style.top),
    ).toBeCloseTo(90, 6);
    expect(restored!.style.width).toBe("360px");
  });

  it("select-all excludes hidden and locked screens", async () => {
    const onScreenSelectionChange = vi.fn();
    const screens = ["visible", "locked", "hidden"].map((id) => ({
      id,
      filename: `${id}.html`,
      content: "<!doctype html><html><body></body></html>",
    }));
    const render = (selectAllRequest: number) => (
      <MultiScreenCanvas
        screens={screens}
        zoom={100}
        selection={{ selectAllRequest, onScreenSelectionChange }}
        hiddenScreenIds={["hidden"]}
        lockedScreenIds={["locked"]}
        onPick={() => {}}
      />
    );

    await act(async () => root.render(render(0)));
    onScreenSelectionChange.mockClear();
    await act(async () => root.render(render(1)));

    expect(onScreenSelectionChange).toHaveBeenLastCalledWith(["visible"]);
  });

  it("leaves a selected board object's double-click to the iframe's own drill-in, without a second keyboard Enter", async () => {
    const onBoardIframeHotkey = vi.fn();
    const boardSelectedSourceId = "board-vector-source";
    await act(async () => {
      root.render(
        <MultiScreenCanvas
          screens={[]}
          zoom={100}
          board={{
            boardFileId: "board-file",
            boardFileContent: `<!doctype html><html><body>
              <svg data-agent-native-node-id="board-vector" data-an-primitive="path" data-an-pen-nodes="[0,[20,80],[180,40],[100,10]]"><path d="M 20 80 L 180 40 L 100 10" /></svg>
            </body></html>`,
            boardFrameGeometry: {
              x: -65536,
              y: -65536,
              width: 131072,
              height: 131072,
            },
            boardEditMode: true,
            boardIsActive: true,
            boardSelectedSelector: '[data-agent-native-node-id="board-vector"]',
            boardSelectedSourceId,
            onBoardIframeHotkey,
          }}
          onPick={() => {}}
        />,
      );
    });

    const boardIframe = container.querySelector<HTMLIFrameElement>(
      "[data-board-surface-layer] iframe[data-design-preview-iframe]",
    );
    expect(boardIframe?.contentWindow).not.toBeNull();
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native:board-selection-rect",
            screenId: "board-file",
            selector: '[data-agent-native-node-id="board-vector"]',
            sourceId: boardSelectedSourceId,
            rect: { left: 20, top: 10, width: 160, height: 70 },
            contentOffsetX: 0,
            contentOffsetY: 0,
          },
          source: boardIframe!.contentWindow,
        }),
      );
    });

    const dragSurface = container.querySelector<HTMLElement>(
      "[data-board-object-selection-box] [data-frame-drag-surface]",
    );
    expect(dragSurface).not.toBeNull();
    await act(async () => {
      dragSurface!.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true, cancelable: true }),
      );
    });

    // The drag surface already replays a coordinate-correct dblclick into the
    // board iframe. A host Enter on top of it raced that drill-in and could
    // land on the collection's last child instead of the child under the
    // pointer (interaction-selection.spec.ts "double-click drills one level").
    expect(onBoardIframeHotkey).not.toHaveBeenCalled();
  });
});

describe("canvas iframe identity", () => {
  it("finds the board iframe through its wrapper even though it has no screen-id attribute", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div data-board-surface-layer>
        <iframe data-design-preview-iframe></iframe>
      </div>
      <iframe data-design-preview-iframe data-screen-iframe-id="screen-a"></iframe>
    `;

    const board = findCanvasIframeForScreen(root, "board", "board");
    const screen = findCanvasIframeForScreen(root, "screen-a", "board");

    expect(board).toBe(root.querySelector("[data-board-surface-layer] iframe"));
    expect(screen?.getAttribute("data-screen-iframe-id")).toBe("screen-a");
  });

  it("renders negative and positive board coordinates inside a bounded paint window", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const rectSpy = vi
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
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <MultiScreenCanvas
            screens={[
              {
                id: "screen-a",
                filename: "screen-a.html",
                content: "<!doctype html><html><body></body></html>",
              },
            ]}
            zoom={100}
            geometry={{
              geometryById: {
                "screen-a": { x: 100, y: 80, width: 320, height: 640 },
              },
            }}
            board={{
              boardFileId: "board",
              boardFileContent: `<!doctype html><html><body>
              <div data-agent-native-node-id="negative" data-an-primitive="rectangle" style="position:absolute;left:-165px;top:-90px;width:84px;height:76px"></div>
              <div data-agent-native-node-id="positive" data-an-primitive="rectangle" style="position:absolute;left:329px;top:210px;width:100px;height:60px"></div>
            </body></html>`,
              boardFrameGeometry: {
                x: -65536,
                y: -65536,
                width: 131072,
                height: 131072,
              },
              boardEditMode: true,
            }}
            onPick={() => {}}
          />,
        );
      });

      const boardLayer = container.querySelector<HTMLElement>(
        "[data-board-surface-layer]",
      );
      const iframe = boardLayer?.querySelector<HTMLIFrameElement>(
        "iframe[data-design-preview-iframe]",
      );
      expect(boardLayer).not.toBeNull();
      expect(iframe).not.toBeNull();
      expect(boardLayer!.style.left).toBe("-3856px");
      expect(boardLayer!.style.top).toBe("-3856px");
      expect(boardLayer!.style.width).toBe("8192px");
      expect(boardLayer!.style.height).toBe("8192px");
      expect(iframe!.srcdoc).toContain(
        "body > [data-agent-native-node-id]{translate:4096px 4096px;}",
      );
      expect(boardLayer?.style.background).toBe("var(--surface-canvas)");
      expect(iframe!.srcdoc).not.toContain("background:hsl(");
      expect(iframe!.getAttribute("data-screen-iframe-id")).toBeNull();
    } finally {
      await act(async () => root.unmount());
      rectSpy.mockRestore();
      container.remove();
    }
  });

  it("re-windows the board after a distant pan without replacing its iframe", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const rectSpy = vi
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
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <MultiScreenCanvas
            screens={[
              {
                id: "screen-a",
                filename: "screen-a.html",
                content: "<!doctype html><html><body></body></html>",
              },
            ]}
            zoom={100}
            creation={{ activeTool: "hand" }}
            geometry={{
              geometryById: {
                "screen-a": { x: 100, y: 80, width: 320, height: 640 },
              },
            }}
            board={{
              boardFileId: "board",
              boardFileContent: `<!doctype html><html><body>
              <div data-agent-native-node-id="negative" data-an-primitive="rectangle" style="position:absolute;left:-165px;top:-90px;width:84px;height:76px"></div>
            </body></html>`,
              boardFrameGeometry: {
                x: -65536,
                y: -65536,
                width: 131072,
                height: 131072,
              },
              boardEditMode: true,
            }}
            onPick={() => {}}
          />,
        );
      });

      const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
      const boardLayer = container.querySelector<HTMLElement>(
        "[data-board-surface-layer]",
      );
      const iframe = boardLayer?.querySelector<HTMLIFrameElement>(
        "iframe[data-design-preview-iframe]",
      );
      expect(surface).not.toBeNull();
      expect(boardLayer).not.toBeNull();
      expect(iframe).not.toBeNull();
      const initialLayerLeft = boardLayer!.style.left;
      const initialSrcdoc = iframe!.srcdoc;

      await act(async () => {
        dispatchMouse(surface!, "mousedown", 400, 300);
        dispatchMouse(window, "mousemove", -26_000, 300);
        await nextAnimationFrame();
        dispatchMouse(window, "mouseup", -26_000, 300);
        await nextAnimationFrame();
      });

      const rewindowedLayer = container.querySelector<HTMLElement>(
        "[data-board-surface-layer]",
      );
      const rewindowedIframe =
        rewindowedLayer?.querySelector<HTMLIFrameElement>(
          "iframe[data-design-preview-iframe]",
        );
      expect(rewindowedLayer!.style.left).not.toBe(initialLayerLeft);
      expect(rewindowedIframe).toBe(iframe);
      expect(rewindowedIframe!.srcdoc).toBe(initialSrcdoc);
    } finally {
      await act(async () => root.unmount());
      rectSpy.mockRestore();
      container.remove();
    }
  });

  it("keeps edge primitives visible and re-focuses the same live iframe when selected at 2% zoom", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const rectSpy = vi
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
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <MultiScreenCanvas
            screens={[]}
            zoom={2}
            creation={{ activeTool: "move" }}
            board={{
              boardFileId: "board",
              boardFileContent: `<!doctype html><html><body>
              <script>window.shouldNeverRunInStaticPreview = true</script>
              <div data-agent-native-node-id="left-edge" data-an-primitive="rectangle" style="position:absolute;left:100px;top:100px;width:100px;height:100px;background:#ef4444"></div>
              <div data-agent-native-node-id="right-edge" data-an-primitive="text" style="position:absolute;left:35000px;top:100px;color:#3b82f6">Edge label</div>
            </body></html>`,
              boardFrameGeometry: {
                x: -65536,
                y: -65536,
                width: 131072,
                height: 131072,
              },
              boardEditMode: true,
            }}
            onPick={() => {}}
          />,
        );
      });

      const surface = container.querySelector<HTMLElement>('[tabindex="-1"]');
      const staticPreview = container.querySelector<HTMLElement>(
        "[data-board-static-preview]",
      );
      const staticIframe = staticPreview?.querySelector<HTMLIFrameElement>(
        "iframe[data-board-static-preview-iframe]",
      );
      const activeLayer = container.querySelector<HTMLElement>(
        "[data-board-surface-layer]",
      );
      const activeIframe = activeLayer?.querySelector<HTMLIFrameElement>(
        "iframe[data-design-preview-iframe]",
      );
      expect(surface).not.toBeNull();
      expect(staticPreview).not.toBeNull();
      expect(staticIframe).not.toBeNull();
      expect(activeIframe).not.toBeNull();
      expect(staticIframe!.getAttribute("sandbox")).toBe("allow-scripts");
      const staticDocument = new DOMParser().parseFromString(
        staticIframe!.srcdoc,
        "text/html",
      );
      const nonce = staticDocument
        .querySelector('meta[name="an-native-static-script-nonce"]')
        ?.getAttribute("content");
      expect(nonce).toBeTruthy();
      expect(
        staticDocument
          .querySelector('meta[http-equiv="Content-Security-Policy"]')
          ?.getAttribute("content"),
      ).toContain(`script-src 'nonce-${nonce}'`);
      for (const script of staticDocument.querySelectorAll("script")) {
        expect(script.getAttribute("nonce")).toBe(nonce);
      }
      expect(staticIframe!.srcdoc).toContain("left-edge");
      expect(staticIframe!.srcdoc).toContain("right-edge");
      expect(staticIframe!.srcdoc).toContain(
        "html,body{background:transparent!important",
      );
      expect(staticIframe?.style.background).toBe("var(--surface-canvas)");
      expect(staticIframe!.srcdoc).not.toContain(
        "window.shouldNeverRunInStaticPreview",
      );

      const initialActiveIframe = activeIframe!;
      const initialActiveSrcdoc = initialActiveIframe.srcdoc;
      const initialActiveLeft = activeLayer!.style.left;
      const postMessage = vi.spyOn(
        initialActiveIframe.contentWindow!,
        "postMessage",
      );

      const worldLayer = container.querySelector<HTMLElement>(
        "[data-multi-screen-canvas-world]",
      );
      expect(worldLayer).not.toBeNull();
      const transformMatch = worldLayer!.style.transform.match(
        /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([\d.]+)\)/,
      );
      expect(transformMatch).not.toBeNull();
      const [, panXStr, panYStr, scaleStr] = transformMatch!;
      const panX = Number.parseFloat(panXStr);
      const panY = Number.parseFloat(panYStr);
      const scale = Number.parseFloat(scaleStr);
      const rightEdgeClick = {
        clientX: panX + (SURFACE_PADDING + 35000) * scale,
        clientY: panY + (SURFACE_PADDING + 100) * scale,
      };

      await act(async () => {
        dispatchMouse(
          surface!,
          "mousedown",
          rightEdgeClick.clientX,
          rightEdgeClick.clientY,
        );
        await nextAnimationFrame();
        await nextAnimationFrame();
      });

      const focusedLayer = container.querySelector<HTMLElement>(
        "[data-board-surface-layer]",
      );
      const focusedIframe = focusedLayer?.querySelector<HTMLIFrameElement>(
        "iframe[data-design-preview-iframe]",
      );
      expect(focusedLayer!.style.left).not.toBe(initialActiveLeft);
      expect(focusedIframe).toBe(initialActiveIframe);
      expect(focusedIframe!.srcdoc).toBe(initialActiveSrcdoc);
      expect(postMessage).toHaveBeenCalledWith(
        {
          type: "select-element",
          selector: '[data-agent-native-node-id="right-edge"]',
          selectorCandidates: ['[data-agent-native-node-id="right-edge"]'],
        },
        "*",
      );
    } finally {
      await act(async () => root.unmount());
      rectSpy.mockRestore();
      container.remove();
    }
  });

  it("cancels a pending static-board handoff when the tool changes before the live post", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const rectSpy = vi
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
    const root = createRoot(container);
    const boardGroup = {
      boardFileId: "board",
      boardFileContent: `<!doctype html><html><body>
        <div data-agent-native-node-id="left-edge" data-an-primitive="rectangle" style="position:absolute;left:100px;top:100px;width:100px;height:100px"></div>
        <div data-agent-native-node-id="right-edge" data-an-primitive="text" style="position:absolute;left:35000px;top:100px">Edge label</div>
      </body></html>`,
      boardFrameGeometry: {
        x: -65536,
        y: -65536,
        width: 131072,
        height: 131072,
      },
    };

    try {
      await act(async () => {
        root.render(
          <MultiScreenCanvas
            screens={[]}
            zoom={2}
            creation={{ activeTool: "move" }}
            board={{ ...boardGroup, boardEditMode: true }}
            onPick={() => {}}
          />,
        );
      });
      const surface = container.querySelector<HTMLElement>('[tabindex="-1"]')!;
      const activeIframe = container.querySelector<HTMLIFrameElement>(
        "[data-board-surface-layer] iframe[data-design-preview-iframe]",
      )!;
      const postMessage = vi.spyOn(activeIframe.contentWindow!, "postMessage");

      await act(async () => {
        dispatchMouse(surface, "mousedown", 706, 8);
        root.render(
          <MultiScreenCanvas
            screens={[]}
            zoom={2}
            creation={{ activeTool: "hand" }}
            board={{ ...boardGroup, boardEditMode: true }}
            onPick={() => {}}
          />,
        );
      });
      await act(async () => {
        await nextAnimationFrame();
        await nextAnimationFrame();
      });

      expect(postMessage).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: "select-element" }),
        "*",
      );
    } finally {
      await act(async () => root.unmount());
      rectSpy.mockRestore();
      container.remove();
    }
  });
});

describe("cold-open iframe culling", () => {
  it("does not render offscreen screen content before or after initial measurement", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const rectSpy = vi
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
    const renderScreenContent = vi.fn((screen: { id: string }) => (
      <div data-rendered-screen={screen.id} />
    ));
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <MultiScreenCanvas
            screens={[
              { id: "active", filename: "active.html", content: "" },
              { id: "far-away", filename: "far.html", content: "" },
            ]}
            activeId="active"
            zoom={100}
            geometry={{
              geometryById: {
                active: { x: 0, y: 0, width: 320, height: 640 },
                "far-away": {
                  x: 100_000,
                  y: 100_000,
                  width: 320,
                  height: 640,
                },
              },
            }}
            renderScreenContent={renderScreenContent}
            onPick={() => {}}
          />,
        );
      });

      expect(renderScreenContent).toHaveBeenCalledTimes(1);
      expect(renderScreenContent.mock.calls[0]?.[0].id).toBe("active");
      expect(
        container.querySelector('[data-rendered-screen="far-away"]'),
      ).toBeNull();
    } finally {
      await act(async () => root.unmount());
      rectSpy.mockRestore();
      container.remove();
    }
  });
});
