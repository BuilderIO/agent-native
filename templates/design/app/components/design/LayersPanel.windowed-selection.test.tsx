// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LayersPanel, type LayersPanelNode } from "./LayersPanel";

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
    // happy-dom lays nothing out; give rows and the scroller a size so the
    // panel mounts only the rows near the top.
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
      ...Array.from({ length: 40 }, (_, index) => ({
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
          selectedIds={["child", "row-0", "row-39"]}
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
      ?.querySelector('[data-layer-node-id="row-38"]')
      ?.closest('[role="treeitem"]');
    if (!row) throw new Error("row-38 is not mounted");
    await act(async () => {
      row.dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail: 1, metaKey: true }),
      );
    });

    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    const [[selectedIds]] = onSelectionChange.mock.calls as [[string[]]];
    expect([...selectedIds].sort()).toEqual(["row-0", "row-38", "row-39"]);
    await act(async () => root.unmount());
  });
});
