// @vitest-environment happy-dom

import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  LayersPanel,
  type LayersPanelHandle,
  type LayersPanelNode,
} from "./LayersPanel";
import {
  mockTreeLayout,
  openCollapseAllItem,
  treeitem,
} from "./LayersPanel.test-utils";

// oracle-change(templates/design/app/components/design/LayersPanel.spec.ts): the drag-state fallback it covered no longer exists now that LayerTree owns drag state
(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

beforeEach(() => mockTreeLayout());
afterEach(() => vi.restoreAllMocks());

function renderPanel({
  layers: initialLayers = [{ id: "n1", name: "Box", type: "element" }],
  onMoveLayer,
}: {
  layers?: LayersPanelNode[];
  onMoveLayer?: () => void;
} = {}) {
  const onToggleLocked = vi.fn();
  const onToggleHidden = vi.fn();
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  let layers = initialLayers;
  const mount = async (nextLayers = layers) => {
    layers = nextLayers;
    await act(async () => {
      root.render(
        <LayersPanel
          layers={layers}
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
          onToggleLocked={onToggleLocked}
          onToggleHidden={onToggleHidden}
          onMoveLayer={onMoveLayer}
        />,
      );
    });
  };
  const click = async (label: string) => {
    const button = Array.from(host.querySelectorAll("button")).find(
      (candidate) => candidate.getAttribute("aria-label") === label,
    );
    if (!button) throw new Error(`no button labelled ${label}`);
    await act(async () => {
      button.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, detail: 1 }),
      );
      button.dispatchEvent(
        new MouseEvent("mouseup", { bubbles: true, detail: 1 }),
      );
      button.dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail: 1 }),
      );
    });
  };
  return { onToggleLocked, onToggleHidden, host, root, mount, click };
}

const layerTreeitem = treeitem;

function layerToggleButton(
  host: HTMLElement,
  id: string,
  kind: "hidden" | "locked",
) {
  const label = kind === "hidden" ? "layersPanel.hide" : "layersPanel.lock";
  return Array.from(layerTreeitem(host, id).querySelectorAll("button")).find(
    (button) => button.getAttribute("aria-label") === label,
  );
}

function setHorizontalBounds(
  element: HTMLElement,
  left: number,
  right: number,
) {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    x: left,
    y: 0,
    left,
    top: 0,
    right,
    bottom: 20,
    width: right - left,
    height: 20,
    toJSON: () => ({}),
  });
}

function mouseOver(row: HTMLElement, clientX: number) {
  row.dispatchEvent(
    new MouseEvent("mouseover", {
      bubbles: true,
      clientX,
      relatedTarget: null,
    }),
  );
}

describe("LayersPanel lock/hide toggles", () => {
  it("invokes onToggleLocked exactly once per click", async () => {
    const panel = renderPanel();
    await panel.mount();
    await panel.click("layersPanel.lock");
    expect(panel.onToggleLocked.mock.calls).toEqual([["n1", true]]);
    expect(panel.onToggleHidden).not.toHaveBeenCalled();
    panel.root.unmount();
  });

  it("invokes onToggleHidden exactly once per click", async () => {
    const panel = renderPanel();
    await panel.mount();
    await panel.click("layersPanel.hide");
    expect(panel.onToggleHidden.mock.calls).toEqual([["n1", true]]);
    expect(panel.onToggleLocked).not.toHaveBeenCalled();
    panel.root.unmount();
  });

  it("invokes onToggleHidden exactly once for a keyboard (detail 0) activation", async () => {
    const panel = renderPanel();
    await panel.mount();
    const button = Array.from(panel.host.querySelectorAll("button")).find(
      (candidate) =>
        candidate.getAttribute("aria-label") === "layersPanel.hide",
    )!;
    await act(async () => {
      button.dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail: 0 }),
      );
    });
    expect(panel.onToggleHidden.mock.calls).toEqual([["n1", true]]);
    panel.root.unmount();
  });

  it.each(["locked", "hidden"] as const)(
    "does not change %s state on a secondary-button press",
    async (kind) => {
      const panel = renderPanel({
        layers: [
          { id: "n1", name: "Box", type: "element" },
          { id: "n2", name: "Circle", type: "element" },
        ],
      });
      await panel.mount();
      const button = layerToggleButton(panel.host, "n1", kind);
      if (!button) throw new Error(`no ${kind} toggle`);

      const event = new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        button: 2,
        detail: 1,
      });
      await act(async () => {
        button.dispatchEvent(event);
      });

      const targetRow = layerTreeitem(panel.host, "n2");
      const targetButton = layerToggleButton(panel.host, "n2", kind);
      if (!targetButton) throw new Error(`no target ${kind} toggle`);
      setHorizontalBounds(targetButton, 10, 30);
      await act(async () => {
        mouseOver(targetRow, 20);
      });

      expect(event.defaultPrevented).toBe(false);
      expect(panel.onToggleLocked).not.toHaveBeenCalled();
      expect(panel.onToggleHidden).not.toHaveBeenCalled();
      panel.root.unmount();
      panel.host.remove();
    },
  );

  it("a drag that starts on a row's eye toggle never starts a row drag", async () => {
    const onMoveLayer = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <LayersPanel
          layers={[
            { id: "n1", name: "Box", type: "element" },
            { id: "n2", name: "Circle", type: "element" },
          ]}
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
          onToggleHidden={() => {}}
          onMoveLayer={onMoveLayer}
        />,
      );
    });
    const hide = Array.from(host.querySelectorAll("button")).find(
      (candidate) =>
        candidate.getAttribute("aria-label") === "layersPanel.hide",
    )!;
    expect(hide.closest('[draggable="true"]')).not.toBeNull();

    await act(async () => {
      hide.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, detail: 1 }),
      );
    });
    const dragStart = new Event("dragstart", {
      bubbles: true,
      cancelable: true,
    });
    await act(async () => {
      hide.dispatchEvent(dragStart);
    });
    expect(dragStart.defaultPrevented).toBe(true);

    window.dispatchEvent(new MouseEvent("mouseup"));
    root.unmount();
    host.remove();
  });

  it("clears the click-drag toggle gesture on window blur instead of applying it to a later hover", async () => {
    const onToggleHidden = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <LayersPanel
          layers={[
            { id: "n1", name: "Box", type: "element" },
            { id: "n2", name: "Circle", type: "element" },
          ]}
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
          onToggleHidden={onToggleHidden}
        />,
      );
    });
    const hideButtons = Array.from(host.querySelectorAll("button")).filter(
      (candidate) =>
        candidate.getAttribute("aria-label") === "layersPanel.hide",
    );
    expect(hideButtons).toHaveLength(2);

    await act(async () => {
      hideButtons[0]!.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, detail: 1 }),
      );
    });
    expect(onToggleHidden.mock.calls).toHaveLength(1);
    const [toggledId] = onToggleHidden.mock.calls[0]!;

    await act(async () => {
      window.dispatchEvent(new Event("blur"));
    });

    await act(async () => {
      hideButtons[1]!.dispatchEvent(
        new MouseEvent("mouseenter", { bubbles: true }),
      );
    });
    expect(onToggleHidden.mock.calls).toEqual([[toggledId, true]]);
    root.unmount();
    host.remove();
  });

  it.each(["hidden", "locked"] as const)(
    "uses each target row's %s control slot and skips rows without it",
    async (kind) => {
      const absent: LayersPanelNode = {
        id: "absent",
        name: "No toggle",
        type: "element",
      };
      if (kind === "hidden") absent.hideable = false;
      else absent.lockable = false;

      const panel = renderPanel({
        layers: [
          { id: "source", name: "Source", type: "element" },
          { id: "target", name: "Target", type: "element" },
          absent,
        ],
        onMoveLayer: () => {},
      });
      try {
        await panel.mount();
        const sourceButton = layerToggleButton(panel.host, "source", kind);
        const targetButton = layerToggleButton(panel.host, "target", kind);
        expect(sourceButton).toBeDefined();
        expect(targetButton).toBeDefined();
        expect(layerToggleButton(panel.host, "absent", kind)).toBeUndefined();

        setHorizontalBounds(sourceButton!, 10, 30);
        setHorizontalBounds(targetButton!, 100, 120);
        const sourceRow = layerTreeitem(panel.host, "source");
        const targetRow = layerTreeitem(panel.host, "target");
        const absentRow = layerTreeitem(panel.host, "absent");
        const onToggle =
          kind === "hidden" ? panel.onToggleHidden : panel.onToggleLocked;

        await act(async () => {
          sourceButton!.dispatchEvent(
            new MouseEvent("mousedown", {
              bubbles: true,
              cancelable: true,
              detail: 1,
              clientX: 20,
            }),
          );
        });
        expect(sourceRow.getAttribute("draggable")).toBe("false");
        expect(onToggle.mock.calls).toEqual([["source", true]]);

        await act(async () => {
          mouseOver(targetRow, 20);
          mouseOver(absentRow, 20);
        });
        expect(onToggle.mock.calls).toEqual([["source", true]]);

        await act(async () => {
          mouseOver(targetRow, 110);
        });
        expect(onToggle.mock.calls).toEqual([
          ["source", true],
          ["target", true],
        ]);

        await act(async () => {
          window.dispatchEvent(new Event("mouseup"));
        });
        expect(sourceRow.getAttribute("draggable")).toBe("true");
      } finally {
        await act(async () => panel.root.unmount());
        panel.host.remove();
      }
    },
  );

  it.each([
    "mouseup",
    "pointerup",
    "pointercancel",
    "lostpointercapture",
    "blur",
  ] as const)(
    "clears the toggle drag and restores row dragging on %s",
    async (endEvent) => {
      const panel = renderPanel({
        layers: [
          { id: "source", name: "Source", type: "element" },
          { id: "target", name: "Target", type: "element" },
        ],
        onMoveLayer: () => {},
      });
      try {
        await panel.mount();
        const sourceButton = layerToggleButton(panel.host, "source", "hidden");
        const targetButton = layerToggleButton(panel.host, "target", "hidden");
        expect(sourceButton).toBeDefined();
        expect(targetButton).toBeDefined();
        setHorizontalBounds(sourceButton!, 10, 30);
        setHorizontalBounds(targetButton!, 10, 30);
        const sourceRow = layerTreeitem(panel.host, "source");
        const targetRow = layerTreeitem(panel.host, "target");

        await act(async () => {
          sourceButton!.dispatchEvent(
            new MouseEvent("mousedown", {
              bubbles: true,
              cancelable: true,
              detail: 1,
              clientX: 20,
            }),
          );
        });
        expect(sourceRow.getAttribute("draggable")).toBe("false");

        await act(async () => {
          window.dispatchEvent(new Event(endEvent));
        });
        expect(sourceRow.getAttribute("draggable")).toBe("true");

        await act(async () => {
          mouseOver(targetRow, 20);
        });
        expect(panel.onToggleHidden.mock.calls).toEqual([["source", true]]);
      } finally {
        await act(async () => panel.root.unmount());
        panel.host.remove();
      }
    },
  );

  it("clears the toggle drag and restores row dragging when its source row unmounts", async () => {
    const target: LayersPanelNode = {
      id: "target",
      name: "Target",
      type: "element",
    };
    const panel = renderPanel({
      layers: [{ id: "source", name: "Source", type: "element" }, target],
      onMoveLayer: () => {},
    });
    try {
      await panel.mount();
      const sourceButton = layerToggleButton(panel.host, "source", "hidden");
      expect(sourceButton).toBeDefined();
      setHorizontalBounds(sourceButton!, 10, 30);
      const sourceRow = layerTreeitem(panel.host, "source");
      await act(async () => {
        sourceButton!.dispatchEvent(
          new MouseEvent("mousedown", {
            bubbles: true,
            cancelable: true,
            detail: 1,
            clientX: 20,
          }),
        );
      });
      expect(sourceRow.getAttribute("draggable")).toBe("false");

      await panel.mount([target]);
      expect(sourceRow.isConnected).toBe(false);
      expect(
        layerTreeitem(panel.host, "target").getAttribute("draggable"),
      ).toBe("true");
      const targetRow = layerTreeitem(panel.host, "target");
      const targetButton = layerToggleButton(panel.host, "target", "hidden");
      expect(targetButton).toBeDefined();
      setHorizontalBounds(targetButton!, 10, 30);
      await act(async () => {
        mouseOver(targetRow, 20);
      });
      expect(panel.onToggleHidden.mock.calls).toEqual([["source", true]]);
    } finally {
      await act(async () => panel.root.unmount());
      panel.host.remove();
    }
  });
});

describe("LayersPanel selection scrolling", () => {
  it("scrolls the layer row for selection and rename", async () => {
    let scrollTarget: HTMLElement | null = null;
    const scrollIntoView = vi.fn(function (this: HTMLElement) {
      scrollTarget = this;
    });
    const ref = createRef<LayersPanelHandle>();
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    try {
      await act(async () => {
        root.render(
          <LayersPanel
            ref={ref}
            layers={[
              {
                id: "root",
                name: "Root",
                type: "frame",
                children: [
                  {
                    id: "child",
                    name: "Child",
                    type: "group",
                    children: [
                      { id: "leaf", name: "Deep layer name", type: "text" },
                    ],
                  },
                ],
              },
            ]}
            selectedIds={["leaf"]}
            expandedIds={["root", "child"]}
            searchQuery=""
            onSearchQueryChange={() => {}}
            onExpandedIdsChange={() => {}}
            onSelectionChange={() => {}}
            onRename={() => {}}
          />,
        );
      });

      await vi.waitFor(() => {
        expect(scrollTarget).toBe(treeitem(host, "leaf"));
        expect(scrollIntoView).toHaveBeenCalledWith({
          block: "nearest",
          inline: "nearest",
        });
      });

      scrollTarget = null;
      scrollIntoView.mockClear();
      await act(async () => {
        expect(ref.current?.beginRename("leaf")).toBe(true);
      });
      await vi.waitFor(() => {
        expect(scrollTarget).toBe(treeitem(host, "leaf"));
        expect(scrollIntoView).toHaveBeenCalledWith({
          block: "nearest",
          inline: "nearest",
        });
      });
    } finally {
      root.unmount();
      host.remove();
      Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
        configurable: true,
        value: originalScrollIntoView,
      });
    }
  });
});

describe("LayersPanel rename field", () => {
  it("focuses the rename field without scrolling the tree", async () => {
    const ref = createRef<LayersPanelHandle>();
    const focus = vi.spyOn(HTMLInputElement.prototype, "focus");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      await act(async () => {
        root.render(
          <LayersPanel
            ref={ref}
            layers={[{ id: "leaf", name: "Leaf", type: "text" }]}
            selectedIds={["leaf"]}
            expandedIds={[]}
            searchQuery=""
            onSearchQueryChange={() => {}}
            onExpandedIdsChange={() => {}}
            onSelectionChange={() => {}}
            onRename={() => {}}
          />,
        );
      });
      await act(async () => {
        expect(ref.current?.beginRename("leaf")).toBe(true);
      });
      await vi.waitFor(() => {
        expect(focus).toHaveBeenCalled();
      });
      for (const call of focus.mock.calls) {
        expect(call).toEqual([{ preventScroll: true }]);
      }
    } finally {
      focus.mockRestore();
      root.unmount();
      host.remove();
    }
  });
});

// oracle-change: the Pages section lists the design's pages (props pages/activePageId), no longer its frames
describe("LayersPanel search affordance", () => {
  it("opens and closes layer search when the search button is clicked", async () => {
    const panel = renderPanel();
    await panel.mount();

    expect(
      panel.host.querySelector(
        'input[placeholder="layersPanel.searchPlaceholder"]',
      ),
    ).toBeNull();

    await panel.click("layersPanel.searchPlaceholder");
    expect(
      panel.host.querySelector(
        'input[placeholder="layersPanel.searchPlaceholder"]',
      ),
    ).not.toBeNull();

    await panel.click("layersPanel.searchPlaceholder");
    expect(
      panel.host.querySelector(
        'input[placeholder="layersPanel.searchPlaceholder"]',
      ),
    ).toBeNull();

    panel.root.unmount();
    panel.host.remove();
  });

  it("places the layer search button beside the Layers heading", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <LayersPanel
          pages={[{ id: "screen-1", name: "Home" }]}
          layers={[{ id: "layer-1", name: "Hero", type: "element" }]}
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
        />,
      );
    });

    const searchButton = Array.from(host.querySelectorAll("button")).find(
      (button) =>
        button.getAttribute("aria-label") === "layersPanel.searchPlaceholder",
    );
    expect(searchButton).toBeDefined();
    const headerOf = (label: string) =>
      Array.from(
        host.querySelectorAll<HTMLElement>(".design-file-panel-section-header"),
      ).find((header) => header.textContent.startsWith(label));
    expect(headerOf("layersPanel.title")?.contains(searchButton as Node)).toBe(
      true,
    );
    expect(
      headerOf("layersPanel.pages")?.querySelector(
        'button[aria-label="layersPanel.searchPlaceholder"]',
      ),
    ).toBeNull();

    root.unmount();
    host.remove();
  });

  it("caps the screens section and exposes a keyboard-resizable divider", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <LayersPanel
          pages={Array.from({ length: 8 }, (_, index) => ({
            id: `screen-${index}`,
            name: `Page ${index}`,
          }))}
          layers={[{ id: "layer-1", name: "Hero", type: "element" }]}
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
        />,
      );
    });

    const screenSection = host.querySelector<HTMLElement>(
      "[data-screen-section]",
    );
    const resizer = host.querySelector<HTMLElement>(
      "[data-screen-section-resizer]",
    );
    expect(screenSection?.style.maxHeight).toBe("30%");
    expect(resizer?.getAttribute("role")).toBe("separator");
    expect(resizer?.getAttribute("aria-label")).toBe(
      "layersPanel.resizeScreens",
    );
    expect(resizer?.getAttribute("aria-orientation")).toBe("horizontal");
    expect(resizer?.hasAttribute("aria-valuemin")).toBe(true);
    expect(resizer?.hasAttribute("aria-valuemax")).toBe(true);
    expect(resizer?.hasAttribute("aria-valuenow")).toBe(true);
    expect(resizer?.tabIndex).toBe(0);

    root.unmount();
    host.remove();
  });

  it("resizes the screens section with ArrowDown, Home, and End", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <LayersPanel
          pages={Array.from({ length: 8 }, (_, index) => ({
            id: `screen-${index}`,
            name: `Page ${index}`,
          }))}
          layers={[{ id: "layer-1", name: "Hero", type: "element" }]}
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
        />,
      );
    });

    const panel = host.querySelector<HTMLElement>("[data-layers-panel]")!;
    const screenSection = host.querySelector<HTMLElement>(
      "[data-screen-section]",
    )!;
    const resizer = host.querySelector<HTMLElement>(
      "[data-screen-section-resizer]",
    )!;
    Object.defineProperty(panel, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ height: 1000 }) as DOMRect,
    });
    Object.defineProperty(screenSection, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ height: 200 }) as DOMRect,
    });

    await act(async () => {
      resizer.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "ArrowDown" }),
      );
    });
    expect(screenSection.style.height).toBe("224px");

    await act(async () => {
      resizer.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Home" }),
      );
    });
    expect(screenSection.style.height).toBe("96px");

    await act(async () => {
      resizer.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "End" }),
      );
    });
    expect(screenSection.style.height).toBe("300px");

    root.unmount();
    host.remove();
  });

  it("scrolls the active screen row into view", async () => {
    const scrollIntoView = vi.fn();
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    try {
      await act(async () => {
        root.render(
          <LayersPanel
            pages={Array.from({ length: 8 }, (_, index) => ({
              id: `screen-${index}`,
              name: `Page ${index}`,
            }))}
            activePageId="screen-7"
            layers={[{ id: "layer-1", name: "Hero", type: "element" }]}
            selectedIds={[]}
            expandedIds={[]}
            searchQuery=""
            onSearchQueryChange={() => {}}
            onExpandedIdsChange={() => {}}
            onSelectionChange={() => {}}
          />,
        );
      });

      await vi.waitFor(() => {
        expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
      });
    } finally {
      root.unmount();
      host.remove();
      Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
        configurable: true,
        value: originalScrollIntoView,
      });
    }
  });
});

describe("LayersPanel row identity", () => {
  it("keeps existing rows and an in-progress rename mounted when a top layer is added", async () => {
    const ref = createRef<LayersPanelHandle>();
    const onRename = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let layers: LayersPanelNode[] = Array.from({ length: 200 }, (_, index) => ({
      id: `layer-${index}`,
      name: `Layer ${index}`,
      type: "element",
    }));
    const render = async () => {
      await act(async () => {
        root.render(
          <LayersPanel
            ref={ref}
            layers={layers}
            selectedIds={[]}
            expandedIds={[]}
            searchQuery=""
            onSearchQueryChange={() => {}}
            onExpandedIdsChange={() => {}}
            onSelectionChange={() => {}}
            onRename={onRename}
          />,
        );
      });
    };

    try {
      await render();
      const existingRows = new Map(
        Array.from(host.querySelectorAll<HTMLElement>('[role="treeitem"]')).map(
          (row) => {
            const id = row.dataset.layerNodeId;
            if (!id) throw new Error("Layer row is missing its node id");
            return [id, row] as const;
          },
        ),
      );
      expect(existingRows.size).toBeGreaterThan(0);
      expect(existingRows.size).toBeLessThan(200);

      await act(async () => {
        expect(ref.current?.beginRename("layer-100")).toBe(true);
      });
      const renameInput = host.querySelector<HTMLInputElement>(
        '[role="treeitem"] input',
      );
      if (!renameInput) throw new Error("Rename input did not open");
      await vi.waitFor(() => expect(document.activeElement).toBe(renameInput));

      await act(async () => {
        const setValue = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set;
        if (!setValue) throw new Error("Input value setter is unavailable");
        setValue.call(renameInput, "Unsaved layer name");
        renameInput.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(renameInput.value).toBe("Unsaved layer name");

      layers = [
        ...layers,
        { id: "new-layer", name: "New layer", type: "element" },
      ];
      await render();

      const updatedRows = Array.from(
        host.querySelectorAll<HTMLElement>('[role="treeitem"]'),
      );
      expect(updatedRows.length).toBeGreaterThan(existingRows.size - 1);
      expect(updatedRows[0]?.dataset.layerNodeId).toBe("new-layer");
      const keptIds = Array.from(existingRows.keys()).filter((id) =>
        updatedRows.some((row) => row.dataset.layerNodeId === id),
      );
      expect(keptIds.length).toBeGreaterThanOrEqual(existingRows.size - 1);
      for (const id of keptIds) {
        expect(updatedRows).toContain(existingRows.get(id));
      }
      expect(host.querySelector('[role="treeitem"] input')).toBe(renameInput);
      expect(document.activeElement).toBe(renameInput);
      expect(renameInput.value).toBe("Unsaved layer name");
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });
});

// oracle-change: Collapse all lives in the Layers filter menu, beside the type filters, so the test opens that menu first
describe("LayersPanel collapse layers", () => {
  it.each([
    { selectedIds: ["group"], expected: ["frame"] },
    { selectedIds: [], expected: [] },
  ])(
    "keeps only ancestors of $selectedIds expanded",
    async ({ selectedIds, expected }) => {
      const host = document.createElement("div");
      document.body.appendChild(host);
      const root = createRoot(host);
      const onExpandedIdsChange = vi.fn();
      try {
        await act(async () => {
          root.render(
            <LayersPanel
              layers={[
                {
                  id: "other",
                  name: "Other",
                  type: "frame",
                  children: [
                    { id: "other-child", name: "Other child", type: "element" },
                  ],
                },
                {
                  id: "frame",
                  name: "Frame",
                  type: "frame",
                  children: [
                    {
                      id: "group",
                      name: "Group",
                      type: "group",
                      children: [{ id: "text", name: "Text", type: "element" }],
                    },
                  ],
                },
              ]}
              selectedIds={selectedIds}
              expandedIds={["other", "frame", "group"]}
              searchQuery=""
              onSearchQueryChange={() => {}}
              onExpandedIdsChange={onExpandedIdsChange}
              onSelectionChange={() => {}}
            />,
          );
        });
        onExpandedIdsChange.mockClear();
        const button = await openCollapseAllItem(host);
        expect(button?.getAttribute("aria-disabled")).not.toBe("true");
        await act(async () => button!.click());
        expect(onExpandedIdsChange.mock.calls).toEqual([[expected]]);
      } finally {
        await act(async () => root.unmount());
        host.remove();
      }
    },
  );
});

describe("LayersPanel row hierarchy", () => {
  // oracle-change: rows are LayerTree rows now, so indent depth, selection state and glyphs are read from the tree's own attributes instead of the custom grid's classes
  it("renders one tree level per nesting depth with selection state on each row", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <LayersPanel
          layers={[
            {
              id: "root",
              name: "Root",
              type: "component",
              children: [
                {
                  id: "child",
                  name: "Child",
                  type: "component",
                  children: [{ id: "leaf", name: "Leaf", type: "element" }],
                },
              ],
            },
          ]}
          selectedIds={["root"]}
          expandedIds={["root", "child"]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
        />,
      );
    });

    const panel = host.querySelector<HTMLElement>("[data-layers-panel]");
    expect(panel).not.toBeNull();
    expect(panel?.className).not.toContain("--design-icon-size");
    expect(panel?.className).not.toContain("--design-section-height");
    expect(panel?.className).not.toContain("--design-control-height");
    expect(panel?.className).not.toContain("--design-row-height");
    expect(panel?.className).toContain("type-body-small");

    const rows = Array.from(
      host.querySelectorAll<HTMLElement>('[role="treeitem"]'),
    );
    expect(rows.map((row) => row.dataset.layerNodeId)).toEqual([
      "root",
      "child",
      "leaf",
    ]);
    expect(rows.map((row) => row.getAttribute("aria-level"))).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(
      rows.map((row) => row.style.getPropertyValue("--layer-depth")),
    ).toEqual(["0", "1", "2"]);
    expect(rows.map((row) => row.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    expect(rows.map((row) => row.dataset.inSelection)).toEqual([
      undefined,
      "true",
      "true",
    ]);
    expect(rows.map((row) => row.getAttribute("aria-expanded"))).toEqual([
      "true",
      "true",
      null,
    ]);
    expect(rows.some((row) => /\brounded/.test(row.className))).toBe(false);
    expect(
      Array.from(
        host.querySelectorAll<SVGElement>(
          '[role="treeitem"] .layer-tree-icon svg',
        ),
      ).every((icon) => icon.classList.contains("tabler-icon")),
    ).toBe(true);

    root.unmount();
    host.remove();
  });
});

describe("LayersPanel row selection", () => {
  it("selects a layer when clicking the row background outside its name", async () => {
    const onSelectionChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    try {
      await act(async () => {
        root.render(
          <LayersPanel
            layers={[
              { id: "first", name: "First", type: "element" },
              { id: "second", name: "Second", type: "element" },
            ]}
            selectedIds={["first"]}
            expandedIds={[]}
            searchQuery=""
            onSearchQueryChange={() => {}}
            onExpandedIdsChange={() => {}}
            onSelectionChange={onSelectionChange}
          />,
        );
      });

      await act(async () => {
        treeitem(host, "second").dispatchEvent(
          new MouseEvent("click", { bubbles: true, detail: 1 }),
        );
      });

      expect(onSelectionChange).toHaveBeenCalledWith(
        ["second"],
        expect.objectContaining({ id: "second", source: "pointer" }),
      );
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });
});

describe("LayersPanel hide and lock toggles", () => {
  it("shows them on the selected row without a hover", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <LayersPanel
          layers={[
            { id: "a", name: "A", type: "element" },
            { id: "b", name: "B", type: "element" },
          ]}
          selectedIds={["a"]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
          onToggleHidden={() => {}}
          onToggleLocked={() => {}}
        />,
      );
    });
    const toggles = (id: string) =>
      Array.from(
        treeitem(host, id).querySelectorAll<HTMLButtonElement>(
          "[data-layer-toggle]",
        ),
      );
    expect(
      toggles("a").map((button) => button.hasAttribute("data-persistent")),
    ).toEqual([true, true]);
    expect(
      toggles("b").map((button) => button.hasAttribute("data-persistent")),
    ).toEqual([false, false]);
    expect(toggles("b").map((button) => button.tabIndex)).toEqual([-1, -1]);
    root.unmount();
    host.remove();
  });

  it("toggles the whole subtree when its chevron is clicked with Alt", async () => {
    const onExpandedIdsChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <LayersPanel
          layers={[
            {
              id: "frame",
              name: "Frame",
              type: "frame",
              children: [
                {
                  id: "group",
                  name: "Group",
                  type: "group",
                  children: [{ id: "text", name: "Text", type: "text" }],
                },
              ],
            },
          ]}
          selectedIds={[]}
          expandedIds={["other"]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={onExpandedIdsChange}
          onSelectionChange={() => {}}
        />,
      );
    });
    const chevron = treeitem(host, "frame").querySelector<HTMLElement>(
      ".layer-tree-disclosure button",
    );
    await act(async () => {
      chevron?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail: 1, altKey: true }),
      );
    });
    expect(onExpandedIdsChange).toHaveBeenCalledTimes(1);
    expect(new Set(onExpandedIdsChange.mock.calls[0]?.[0])).toEqual(
      new Set(["other", "frame", "group"]),
    );
    root.unmount();
    host.remove();
  });
});
