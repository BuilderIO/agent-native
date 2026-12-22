// @vitest-environment happy-dom
// oracle-change: the File tab no longer lists components, so the components section test is gone

import { act } from "react";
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

beforeEach(() => mockTreeLayout());

let cleanup: (() => Promise<void>) | null = null;
afterEach(async () => {
  await cleanup?.();
  cleanup = null;
  vi.restoreAllMocks();
});

const layers: LayersPanelNode[] = [
  {
    id: "card",
    name: "Card",
    type: "component",
    children: [{ id: "title", name: "Title", type: "text" }],
  },
];

describe("component layer disclosure arrow", () => {
  it("expands a created component row when its arrow is clicked", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onExpandedIdsChange = vi.fn();
    await act(async () => {
      root.render(
        <LayersPanel
          layers={layers}
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={onExpandedIdsChange}
          onSelectionChange={() => {}}
        />,
      );
    });
    cleanup = async () => {
      await act(async () => root.unmount());
      host.remove();
    };
    const chevron = treeitem(host, "card").querySelector<HTMLElement>(
      ".layer-tree-disclosure button",
    );
    expect(chevron?.getAttribute("aria-label")).toBe("layersPanel.expand");
    await act(async () => chevron?.click());
    expect(onExpandedIdsChange).toHaveBeenCalledWith(["card"]);
  });
});
