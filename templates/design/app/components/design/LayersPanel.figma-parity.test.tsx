// @vitest-environment happy-dom

import {
  ColumnsIcon,
  Component1Icon,
  FrameIcon,
  GroupIcon,
  RowsIcon,
} from "@radix-ui/react-icons";
import { act, createRef, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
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
  const ref = createRef<LayersPanelHandle>();
  let current: PanelProps = {
    layers: [{ id: "n1", name: "Box", type: "element" }],
    selectedIds: [],
    expandedIds: [],
    searchQuery: "",
    onSearchQueryChange: () => {},
    onExpandedIdsChange: () => {},
    onSelectionChange: () => {},
    ...props,
  };
  const render = async (next: Partial<PanelProps> = {}) => {
    current = { ...current, ...next };
    await act(async () => {
      root.render(<LayersPanel ref={ref} {...current} />);
    });
  };
  await render();
  cleanup = async () => {
    await act(async () => root.unmount());
    host.remove();
  };
  return { host, ref, render };
}

const rowButton = treeitem;

function rowIcon(host: HTMLElement, id: string) {
  const icon = rowButton(host, id).querySelector<HTMLElement>(
    ".layer-tree-icon",
  );
  if (!icon) throw new Error(`no icon for ${id}`);
  return icon;
}

function iconName(host: HTMLElement, id: string) {
  const svg = rowIcon(host, id).querySelector("svg");
  const tabler = Array.from(svg?.classList ?? []).find(
    (name) => name.startsWith("tabler-icon-") && name !== "tabler-icon",
  );
  return tabler ?? svg?.querySelector("path")?.getAttribute("d") ?? undefined;
}

function radixPath(Icon: typeof FrameIcon) {
  return /\sd="([^"]+)"/.exec(renderToStaticMarkup(<Icon />))?.[1];
}

async function pressKey(
  target: HTMLElement,
  key: string,
  init: KeyboardEventInit = {},
) {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, ...init }),
    );
  });
}

describe("LayersPanel row context menu", () => {
  it("selects an unselected row, then opens the shared canvas menu at the pointer", async () => {
    const onSelectionChange = vi.fn();
    const onOpenContextMenu = vi.fn();
    const { host } = await renderPanel({
      layers: [
        { id: "first", name: "First", type: "element" },
        { id: "second", name: "Second", type: "element" },
      ],
      selectedIds: ["first"],
      onSelectionChange,
      onOpenContextMenu,
    });

    const event = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: 40,
      clientY: 120,
    });
    await act(async () => {
      rowButton(host, "second").dispatchEvent(event);
    });

    expect(onSelectionChange).toHaveBeenCalledWith(
      ["second"],
      expect.objectContaining({ id: "second" }),
    );
    expect(onOpenContextMenu).toHaveBeenCalledWith({
      clientX: 40,
      clientY: 120,
    });
    expect(onSelectionChange.mock.invocationCallOrder[0]).toBeLessThan(
      onOpenContextMenu.mock.invocationCallOrder[0]!,
    );
    expect(event.defaultPrevented).toBe(true);
    expect(host.querySelector('[role="menu"]')).toBeNull();
  });

  it("keeps a multi-selection when the right-clicked row is part of it", async () => {
    const onSelectionChange = vi.fn();
    const onOpenContextMenu = vi.fn();
    const { host } = await renderPanel({
      layers: [
        { id: "first", name: "First", type: "element" },
        { id: "second", name: "Second", type: "element" },
      ],
      selectedIds: ["first", "second"],
      onSelectionChange,
      onOpenContextMenu,
    });

    await act(async () => {
      rowButton(host, "second").dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: 1,
          clientY: 2,
        }),
      );
    });

    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(onOpenContextMenu).toHaveBeenCalledTimes(1);
  });
});

describe("LayersPanel rename with Tab", () => {
  it("commits and moves the rename to the next layer, and Shift+Tab goes back", async () => {
    const onRename = vi.fn();
    const { host, ref } = await renderPanel({
      layers: [
        { id: "a", name: "Alpha", type: "element" },
        { id: "b", name: "Bravo", type: "element" },
        { id: "c", name: "Charlie", type: "element" },
      ],
      onRename,
    });
    const order = Array.from(
      host.querySelectorAll<HTMLElement>('[role="treeitem"]'),
    ).map((row) => row.dataset.layerNodeId);
    expect(order).toHaveLength(3);
    const [first, second] = order as [string, string, string];

    await act(async () => {
      expect(ref.current?.beginRename(first)).toBe(true);
    });
    const firstInput = host.querySelector<HTMLInputElement>(
      '[role="treeitem"] input',
    )!;
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!;
      setValue.call(firstInput, "Renamed");
      firstInput.dispatchEvent(new Event("input", { bubbles: true }));
    });

    await pressKey(firstInput, "Tab");

    expect(onRename).toHaveBeenCalledWith(first, "Renamed");
    const secondInput = rowButton(host, second).querySelector<HTMLInputElement>(
      "input",
    );
    expect(secondInput).not.toBeNull();
    await vi.waitFor(() => expect(document.activeElement).toBe(secondInput));

    await pressKey(secondInput!, "Tab", { shiftKey: true });

    expect(rowButton(host, first).querySelector("input")).not.toBeNull();
    expect(rowButton(host, second).querySelector("input")).toBeNull();
  });
});

describe("LayersPanel search", () => {
  it.each(["click", "keyboard", "range"] as const)(
    "preserves layers outside the filter when adding a row by %s",
    async (input) => {
      const onSelectionChange = vi.fn();
      const { host } = await renderPanel({
        layers: [
          { id: "alpha", name: "Alpha", type: "element" },
          { id: "beta", name: "Beta", type: "element" },
          { id: "gamma", name: "Gamma", type: "element" },
        ],
        selectedIds: ["alpha", "beta"],
        searchQuery: "Gamma",
        onSelectionChange,
      });
      const gamma = rowButton(host, "gamma");

      if (input === "keyboard") {
        await pressKey(gamma, " ", { metaKey: true });
      } else {
        await act(async () => {
          gamma.dispatchEvent(
            new MouseEvent("click", {
              bubbles: true,
              detail: 1,
              metaKey: true,
              shiftKey: input === "range",
            }),
          );
        });
      }

      expect(onSelectionChange).toHaveBeenCalledExactlyOnceWith(
        ["alpha", "beta", "gamma"],
        expect.objectContaining({ id: "gamma", additive: true }),
      );
    },
  );

  function searchInput(host: HTMLElement) {
    return host.querySelector<HTMLInputElement>(
      'input[placeholder="layersPanel.searchPlaceholder"]',
    );
  }

  it("clears on the first Escape and closes on the second", async () => {
    const onSearchQueryChange = vi.fn();
    const panel = await renderPanel({
      searchQuery: "box",
      onSearchQueryChange,
    });
    const input = searchInput(panel.host)!;
    expect(input).not.toBeNull();

    await pressKey(input, "Escape");
    expect(onSearchQueryChange).toHaveBeenCalledWith("");
    await panel.render({ searchQuery: "" });
    expect(searchInput(panel.host)).not.toBeNull();

    await pressKey(searchInput(panel.host)!, "Escape");
    expect(searchInput(panel.host)).toBeNull();
  });

  it("offers a clear button that empties and closes the search", async () => {
    const onSearchQueryChange = vi.fn();
    const panel = await renderPanel({
      searchQuery: "box",
      onSearchQueryChange,
    });
    const clear = panel.host.querySelector<HTMLButtonElement>(
      'button[aria-label="layersPanel.clearSearch"]',
    );
    expect(clear).not.toBeNull();

    await act(async () => clear!.click());
    expect(onSearchQueryChange).toHaveBeenCalledWith("");
    await panel.render({ searchQuery: "" });
    expect(searchInput(panel.host)).toBeNull();
  });

  it("highlights the matched part of a layer name", async () => {
    const { host } = await renderPanel({
      layers: [{ id: "n1", name: "Hero Box", type: "element" }],
      searchQuery: "box",
    });
    const mark = rowButton(host, "n1").querySelector("mark");
    expect(mark?.textContent).toBe("Box");
    expect(rowButton(host, "n1").textContent).toContain("Hero Box");
  });
});

describe("LayersPanel canvas hover sync", () => {
  it("reports the hovered and left layer ids", async () => {
    const onHoverLayer = vi.fn();
    const onLeaveLayer = vi.fn();
    const { host } = await renderPanel({ onHoverLayer, onLeaveLayer });
    const row = rowButton(host, "n1");
    await act(async () => {
      row.dispatchEvent(
        new MouseEvent("mouseover", { bubbles: true, relatedTarget: null }),
      );
    });
    expect(onHoverLayer).toHaveBeenCalledWith("n1");
    await act(async () => {
      row.dispatchEvent(
        new MouseEvent("mouseout", { bubbles: true, relatedTarget: null }),
      );
    });
    expect(onLeaveLayer).toHaveBeenCalledWith("n1");
  });

  it("marks the canvas-hovered layer when it is not selected", async () => {
    const { host } = await renderPanel({ hoveredLayerId: "n1" });
    expect(rowButton(host, "n1").className).toContain("bg-fill-hover");
  });
});

describe("LayersPanel layer icons", () => {
  it("draws an implicit-direction flex container as a horizontal auto layout", async () => {
    const { host } = await renderPanel({
      layers: [
        {
          id: "row",
          name: "Row",
          type: "frame",
          layout: { display: "flex", isFlexContainer: true },
        },
        {
          id: "stack",
          name: "Stack",
          type: "frame",
          layout: {
            display: "flex",
            flexDirection: "column",
            isFlexContainer: true,
          },
        },
      ],
    });
    expect(iconName(host, "row")).toBe(radixPath(ColumnsIcon));
    expect(iconName(host, "stack")).toBe(radixPath(RowsIcon));
  });

  it("gives frames, groups and real components their own glyphs", async () => {
    const layers: LayersPanelNode[] = [
      { id: "frame", name: "Card", type: "frame" },
      { id: "group", name: "Group", type: "group" },
      { id: "component", name: "Button", type: "component" },
      {
        id: "instance",
        name: "Button copy",
        type: "component",
        selectionTone: "instance",
      },
      {
        id: "variant",
        name: "Primary button",
        type: "component",
        selectionTone: "variant",
      },
      {
        id: "button",
        name: "Action",
        type: "frame",
        tagName: "button",
        isComponent: true,
      },
    ];
    const { host } = await renderPanel({ layers });

    expect(iconName(host, "frame")).toBe(radixPath(FrameIcon));
    expect(iconName(host, "group")).toBe(radixPath(GroupIcon));
    expect(iconName(host, "component")).toBe(radixPath(Component1Icon));
    expect(iconName(host, "button")).toBe(radixPath(FrameIcon));
    expect(
      rowIcon(host, "component").querySelector('[data-tone="component"]'),
    ).not.toBeNull();
    expect(
      rowIcon(host, "instance").querySelector('[data-tone="instance"]'),
    ).not.toBeNull();
    expect(
      rowIcon(host, "variant").querySelector('[data-tone="variant"]'),
    ).not.toBeNull();
    expect(rowIcon(host, "button").querySelector("[data-tone]")).toBeNull();
  });
});

// oracle-change: Collapse all is an item in the Layers filter menu, not an icon button
describe("LayersPanel collapse all", () => {
  it("is labelled for every layer and collapses the selection path when nothing else is open", async () => {
    const onExpandedIdsChange = vi.fn();
    const { host } = await renderPanel({
      layers: [
        {
          id: "screen",
          name: "Home",
          type: "frame",
          children: [{ id: "leaf", name: "Leaf", type: "element" }],
        },
      ],
      selectedIds: ["leaf"],
      expandedIds: ["screen"],
      onExpandedIdsChange,
    });
    onExpandedIdsChange.mockClear();

    const button = await openCollapseAllItem(host);
    expect(button?.getAttribute("aria-disabled")).not.toBe("true");

    await act(async () => button!.click());
    expect(onExpandedIdsChange).toHaveBeenCalledWith([]);
  });

  it("is disabled when nothing is expanded", async () => {
    const { host } = await renderPanel({
      layers: [
        {
          id: "screen",
          name: "Home",
          type: "frame",
          children: [{ id: "leaf", name: "Leaf", type: "element" }],
        },
      ],
      expandedIds: [],
    });
    expect(
      (await openCollapseAllItem(host))?.getAttribute("aria-disabled"),
    ).toBe("true");
  });
});

describe("LayersPanel drag autoscroll", () => {
  it("continues between rows and stops when the drag leaves the scroll container", async () => {
    const { host } = await renderPanel({
      layers: [
        { id: "first", name: "First", type: "element" },
        { id: "second", name: "Second", type: "element" },
      ],
      onMoveLayer: vi.fn(),
    });
    const first = rowButton(host, "first");
    const second = rowButton(host, "second");
    const scroller = first.closest<HTMLElement>('[role="tree"]');
    if (!scroller) throw new Error("Missing Layers scroller");
    vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 240, 400),
    );
    const dataTransfer = new DataTransfer();
    const drag = (
      target: HTMLElement,
      type: string,
      relatedTarget: HTMLElement | null = null,
    ) =>
      target.dispatchEvent(
        Object.assign(
          new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            clientY: 395,
            relatedTarget,
          }),
          { dataTransfer },
        ),
      );

    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
    });
    try {
      await act(async () => {
        drag(first, "dragstart");
        drag(first, "dragover");
        vi.advanceTimersToNextFrame();
      });
      const started = scroller.scrollTop;
      expect(started).toBeGreaterThan(0);

      await act(async () => {
        drag(first, "dragleave", second);
        vi.advanceTimersToNextFrame();
      });
      const stillScrolling = scroller.scrollTop;
      expect(stillScrolling).toBeGreaterThan(started);

      await act(async () => {
        drag(second, "dragleave", host);
        vi.advanceTimersToNextFrame();
      });
      expect(scroller.scrollTop).toBe(stillScrolling);
    } finally {
      await act(async () => {
        drag(first, "dragend");
      });
      vi.useRealTimers();
    }
  });
});
