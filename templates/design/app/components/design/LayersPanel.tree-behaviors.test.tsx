// @vitest-environment happy-dom

import { act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LayersPanel, type LayersPanelNode } from "./LayersPanel";
import { mockTreeLayout, treeitem } from "./LayersPanel.test-utils";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

type PanelProps = ComponentProps<typeof LayersPanel>;

let cleanup: (() => Promise<void>) | null = null;

beforeEach(() => mockTreeLayout());
afterEach(async () => {
  await cleanup?.();
  cleanup = null;
  vi.restoreAllMocks();
});

async function renderPanel(props: Partial<PanelProps> = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <LayersPanel
        layers={[]}
        selectedIds={[]}
        expandedIds={[]}
        searchQuery=""
        onSearchQueryChange={() => {}}
        onExpandedIdsChange={() => {}}
        onSelectionChange={() => {}}
        {...props}
      />,
    );
  });
  cleanup = async () => {
    await act(async () => root.unmount());
    host.remove();
  };
  return host;
}

const flat: LayersPanelNode[] = [
  { id: "a", name: "A", type: "text" },
  { id: "b", name: "B", type: "text" },
  { id: "c", name: "C", type: "text" },
];

async function click(row: HTMLElement, init: MouseEventInit = {}) {
  await act(async () => {
    row.dispatchEvent(
      new MouseEvent("click", { bubbles: true, detail: 1, ...init }),
    );
  });
}

describe("LayersPanel selection gestures", () => {
  it("extends from the anchor on Shift+click and toggles on Cmd+click", async () => {
    const onSelectionChange = vi.fn();
    const host = await renderPanel({
      layers: flat,
      selectedIds: ["a"],
      onSelectionChange,
    });

    await click(treeitem(host, "c"), { shiftKey: true });
    expect(new Set(onSelectionChange.mock.calls[0]?.[0])).toEqual(
      new Set(["a", "b", "c"]),
    );
    expect(onSelectionChange.mock.calls[0]?.[1]).toMatchObject({
      id: "c",
      range: true,
      additive: false,
      source: "pointer",
    });

    onSelectionChange.mockClear();
    await click(treeitem(host, "b"), { metaKey: true });
    expect(onSelectionChange.mock.calls[0]?.[0]).toEqual(["a", "b"]);
    expect(onSelectionChange.mock.calls[0]?.[1]).toMatchObject({
      additive: true,
    });
  });

  it("selects from the keyboard and reports the source", async () => {
    const onSelectionChange = vi.fn();
    const host = await renderPanel({ layers: flat, onSelectionChange });
    await act(async () => {
      treeitem(host, "b").dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", bubbles: true }),
      );
    });
    expect(onSelectionChange).toHaveBeenCalledWith(
      ["b"],
      expect.objectContaining({ id: "b", source: "keyboard" }),
    );
  });
});

describe("LayersPanel non-selectable sections", () => {
  it("lists code layers under a heading that expands but never selects", async () => {
    const onSelectionChange = vi.fn();
    const onExpandedIdsChange = vi.fn();
    const host = await renderPanel({
      layers: flat,
      codeLayers: [{ id: "script", name: "Script", type: "code" }],
      onSelectionChange,
      onExpandedIdsChange,
    });
    const heading = treeitem(host, "__design_layers_code__");
    expect(heading.hasAttribute("aria-selected")).toBe(false);
    expect(heading.getAttribute("draggable")).toBe("false");
    await click(heading);
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(heading.querySelector("[data-layer-toggle]")).toBeNull();
    const disclosure = heading.querySelector<HTMLElement>("button");
    if (!disclosure) throw new Error("no disclosure");
    await click(disclosure);
    expect(onExpandedIdsChange).toHaveBeenCalledWith([
      "__design_layers_code__",
    ]);
  });
});

describe("LayersPanel lazy children", () => {
  it("offers to expand a row whose children are built on open", async () => {
    const onExpandedIdsChange = vi.fn();
    const host = await renderPanel({
      layers: [
        { id: "lazy", name: "Lazy", type: "frame", childrenPending: true },
      ],
      onExpandedIdsChange,
    });
    const chevron = treeitem(host, "lazy").querySelector<HTMLElement>(
      ".layer-tree-disclosure button",
    );
    if (!chevron) throw new Error("no disclosure");
    await click(chevron);
    expect(onExpandedIdsChange).toHaveBeenCalledWith(["lazy"]);
  });

  it("shows no disclosure on an empty frame", async () => {
    const host = await renderPanel({
      layers: [{ id: "empty", name: "Empty", type: "frame" }],
    });
    expect(
      treeitem(host, "empty").querySelector(".layer-tree-disclosure button"),
    ).toBeNull();
  });
});

describe("LayersPanel drag and drop", () => {
  function dragEvent(type: string, dataTransfer: DataTransfer, altKey = false) {
    return Object.assign(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientY: 16 }),
      { dataTransfer, altKey },
    );
  }

  async function drag(
    host: HTMLElement,
    from: string,
    to: string,
    altKey: boolean,
  ) {
    const source = treeitem(host, from);
    const target = treeitem(host, to);
    vi.spyOn(target, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 32),
    );
    const dataTransfer = new DataTransfer();
    await act(async () => {
      source.dispatchEvent(dragEvent("dragstart", dataTransfer));
      target.dispatchEvent(dragEvent("dragover", dataTransfer, altKey));
    });
    await act(async () => {
      target.dispatchEvent(dragEvent("drop", dataTransfer, altKey));
      source.dispatchEvent(dragEvent("dragend", dataTransfer));
    });
  }

  it("moves a layer to the DOM side of the drop edge and carries Alt as duplicate", async () => {
    const onMoveLayer = vi.fn();
    const host = await renderPanel({ layers: flat, onMoveLayer });
    await drag(host, "a", "b", true);
    expect(onMoveLayer).toHaveBeenCalledWith({
      draggedIds: ["a"],
      targetId: "b",
      placement: "before",
      duplicate: true,
    });
  });

  it("moves keyboard-selected siblings in document order without a drag payload", async () => {
    const onMoveLayer = vi.fn();
    const host = await renderPanel({
      layers: flat,
      selectedIds: ["b", "a"],
      onMoveLayer,
    });
    await act(async () => {
      treeitem(host, "b").dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowUp",
          altKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(onMoveLayer).toHaveBeenCalledExactlyOnceWith({
      draggedIds: ["a", "b"],
      targetId: "c",
      placement: "after",
      duplicate: false,
    });
  });

  it("drops nothing when the editor refuses the move", async () => {
    const onMoveLayer = vi.fn();
    const canMoveLayer = vi.fn(() => false);
    const host = await renderPanel({ layers: flat, onMoveLayer, canMoveLayer });
    await drag(host, "a", "b", false);
    expect(canMoveLayer).toHaveBeenCalled();
    expect(onMoveLayer).not.toHaveBeenCalled();
    expect(treeitem(host, "b").hasAttribute("data-drop")).toBe(false);
  });

  it("keeps locked layers in place", async () => {
    const host = await renderPanel({
      layers: [
        { id: "a", name: "A", type: "text", locked: true },
        { id: "b", name: "B", type: "text" },
      ],
      onMoveLayer: () => {},
    });
    expect(treeitem(host, "a").getAttribute("draggable")).toBe("false");
    expect(treeitem(host, "b").getAttribute("draggable")).toBe("true");
  });
});
