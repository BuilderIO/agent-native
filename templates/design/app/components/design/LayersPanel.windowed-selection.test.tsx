// @vitest-environment happy-dom

import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  LayersPanel,
  mountedLayerRowSegments,
  type LayersPanelHandle,
  type LayersPanelNode,
} from "./LayersPanel";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

const ROW_HEIGHT_PX = 20;
const VIEWPORT_HEIGHT_PX = 100;

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("Layers panel selection with windowed rows", () => {
  it("keeps selected rows scrolled out of view and drops ones hidden in collapsed groups", async () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
      ROW_HEIGHT_PX,
    );
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(
      VIEWPORT_HEIGHT_PX,
    );
    const layers: LayersPanelNode[] = [
      {
        id: "group",
        name: "Group",
        type: "element",
        children: [{ id: "child", name: "Child", type: "element" }],
      },
      ...Array.from({ length: 400 }, (_, index) => ({
        id: `row-${index}`,
        name: `Row ${index}`,
        type: "element" as const,
      })),
    ];
    const onSelectionChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <LayersPanel
          layers={layers}
          selectedIds={["child", "row-0", "row-399"]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={onSelectionChange}
          onToggleLocked={() => {}}
          onToggleHidden={() => {}}
        />,
      );
    });
    const tree = host.querySelector('[role="tree"]');
    expect(tree?.querySelector('[data-layer-node-id="row-0"]')).toBeNull();

    const row = tree
      ?.querySelector('[data-layer-node-id="row-398"]')
      ?.closest('[role="treeitem"]');
    if (!row) throw new Error("row-398 is not mounted");
    await act(async () => {
      row.dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail: 1, metaKey: true }),
      );
    });

    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    const [[selectedIds]] = onSelectionChange.mock.calls as [[string[]]];
    expect([...selectedIds].sort()).toEqual(["row-0", "row-398", "row-399"]);
    await act(async () => root.unmount());
  });

  it("keeps the focused row mounted and focused when it scrolls out of the window", async () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
      ROW_HEIGHT_PX,
    );
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(
      VIEWPORT_HEIGHT_PX,
    );
    const layers: LayersPanelNode[] = Array.from(
      { length: 400 },
      (_, index) => ({
        id: `row-${index}`,
        name: `Row ${index}`,
        type: "element" as const,
      }),
    );
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <LayersPanel
          layers={layers}
          selectedIds={["row-399"]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
          onToggleLocked={() => {}}
          onToggleHidden={() => {}}
        />,
      );
    });
    const tree = host.querySelector('[role="tree"]');
    const container = tree?.parentElement;
    const focused = tree?.querySelector<HTMLElement>(
      '[data-layer-row-button][data-layer-node-id="row-398"]',
    );
    if (!tree || !container || !focused) {
      throw new Error("row-398 is not mounted");
    }
    await act(async () => focused.focus());

    const scrollTop = 300 * ROW_HEIGHT_PX;
    await act(async () => {
      Object.defineProperty(container, "scrollTop", {
        configurable: true,
        value: scrollTop,
      });
      vi.spyOn(tree, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, -scrollTop, 200, 400 * ROW_HEIGHT_PX),
      );
      container.dispatchEvent(new Event("scroll"));
    });

    expect(tree.querySelector('[data-layer-node-id="row-100"]')).not.toBeNull();
    expect(tree.querySelector('[data-layer-node-id="row-397"]')).toBeNull();
    expect(focused.isConnected).toBe(true);
    expect(document.activeElement).toBe(focused);
    await act(async () => root.unmount());
  });
});

describe("Layers panel row focus through its handle", () => {
  it("mounts and focuses a row windowed out of view, and refuses rows it does not show", async () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
      ROW_HEIGHT_PX,
    );
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(
      VIEWPORT_HEIGHT_PX,
    );
    const layers: LayersPanelNode[] = [
      ...Array.from({ length: 400 }, (_, index) => ({
        id: `row-${index}`,
        name: `Row ${index}`,
        type: "element" as const,
      })),
      {
        id: "locked",
        name: "Locked",
        type: "element",
        selectable: false,
      },
    ];
    const ref = createRef<LayersPanelHandle>();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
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
          onToggleLocked={() => {}}
          onToggleHidden={() => {}}
        />,
      );
    });
    const rowButton = () =>
      host.querySelector<HTMLElement>(
        '[data-layer-row-button][data-layer-node-id="row-0"]',
      );
    expect(rowButton()).toBeNull();

    expect(ref.current?.canFocusRow("row-0")).toBe(true);
    expect(ref.current?.canFocusRow("locked")).toBe(false);
    expect(ref.current?.canFocusRow("missing")).toBe(false);
    await act(async () => ref.current?.focusRow("row-0"));

    expect(rowButton()).not.toBeNull();
    expect(document.activeElement).toBe(rowButton());
    await act(async () => root.unmount());
  });
});

describe("mountedLayerRowSegments", () => {
  const viewport = { firstRow: 900, visibleCount: 10, rowHeight: 20 };

  it("mounts a far pinned row on its own instead of every row up to it", () => {
    expect(mountedLayerRowSegments(1000, viewport, [3])).toEqual([
      { start: 3, end: 4 },
      { start: 888, end: 922 },
    ]);
  });

  it("merges a pinned row that touches the viewport range", () => {
    expect(mountedLayerRowSegments(1000, viewport, [922, 887])).toEqual([
      { start: 887, end: 923 },
    ]);
  });

  it("mounts every row of a tree too small to window", () => {
    expect(
      mountedLayerRowSegments(
        300,
        { firstRow: 200, visibleCount: 10, rowHeight: 20 },
        [],
      ),
    ).toEqual([{ start: 0, end: 300 }]);
  });

  it("mounts every row before the viewport is measured", () => {
    expect(
      mountedLayerRowSegments(
        5,
        { firstRow: 0, visibleCount: 0, rowHeight: 0 },
        [],
      ),
    ).toEqual([{ start: 0, end: 5 }]);
  });
});
