// @vitest-environment happy-dom

import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  LayersPanel,
  type LayersPanelHandle,
  type LayersPanelNode,
} from "./LayersPanel";
import {
  mockTreeLayout,
  treeitem,
  treeitemOrNull,
} from "./LayersPanel.test-utils";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

const ROW_HEIGHT_PX = 32;

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("Layers panel selection with windowed rows", () => {
  it("keeps selected rows scrolled out of view and drops ones hidden in collapsed groups", async () => {
    mockTreeLayout();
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
    await vi.waitFor(() =>
      expect(treeitemOrNull(host, "row-398")).not.toBeNull(),
    );
    expect(treeitemOrNull(host, "row-0")).toBeNull();

    const row = treeitem(host, "row-398");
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
    mockTreeLayout();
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
    const tree = host.querySelector<HTMLElement>('[role="tree"]');
    await vi.waitFor(() =>
      expect(treeitemOrNull(host, "row-398")).not.toBeNull(),
    );
    const focused = treeitem(host, "row-398");
    if (!tree) throw new Error("tree is not mounted");
    await act(async () => focused.focus());

    const scrollTop = 100 * ROW_HEIGHT_PX;
    await act(async () => {
      Object.defineProperty(tree, "scrollTop", {
        configurable: true,
        value: scrollTop,
      });
      tree.dispatchEvent(new Event("scroll"));
    });

    expect(treeitemOrNull(host, "row-299")).not.toBeNull();
    expect(treeitemOrNull(host, "row-390")).toBeNull();
    expect(focused.isConnected).toBe(true);
    expect(document.activeElement).toBe(focused);
    await act(async () => root.unmount());
  });
});

describe("Layers panel row focus through its handle", () => {
  it("mounts and focuses a row windowed out of view, and refuses rows it does not show", async () => {
    mockTreeLayout();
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
    const row = () => treeitemOrNull(host, "row-0");
    expect(row()).toBeNull();

    expect(ref.current?.canFocusRow("row-0")).toBe(true);
    expect(ref.current?.canFocusRow("locked")).toBe(false);
    expect(ref.current?.canFocusRow("missing")).toBe(false);
    await act(async () => ref.current?.focusRow("row-0"));

    expect(row()).not.toBeNull();
    expect(document.activeElement).toBe(row());
    await act(async () => root.unmount());
  });
});

describe("Layers panel windowing", () => {
  it("mounts a window of rows instead of every layer", async () => {
    mockTreeLayout();
    const layers: LayersPanelNode[] = Array.from(
      { length: 1000 },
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
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
        />,
      );
    });
    const mounted = host.querySelectorAll('[role="treeitem"]').length;
    expect(mounted).toBeGreaterThan(0);
    expect(mounted).toBeLessThan(100);
    expect(
      host.querySelector('[role="treeitem"]')?.getAttribute("aria-setsize"),
    ).toBe("1000");
    await act(async () => root.unmount());
  });
});
