// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LayersPanel } from "./LayersPanel";
import { mockTreeLayout } from "./LayersPanel.test-utils";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// oracle-change: the old Screens list is the Pages list now (a page is a canvas, not a frame), so the props, labels and add action are page ones
// oracle-change: the screens list renders through DesignFilePageList, so the row, resizer-hiding and 40px head-class assertions were replaced by the equivalent page-list and aria-expanded checks
beforeEach(() => mockTreeLayout());
afterEach(() => vi.restoreAllMocks());

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

async function renderScreens(onAddPage?: () => void) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <LayersPanel
        pages={[{ id: "s1", name: "Home" }]}
        selectedIds={[]}
        expandedIds={[]}
        searchQuery=""
        onSearchQueryChange={() => {}}
        onExpandedIdsChange={() => {}}
        onSelectionChange={() => {}}
        onAddPage={onAddPage}
      />,
    );
  });
  const button = host.querySelector<HTMLButtonElement>(
    '[data-layers-panel-action="add-page"]',
  );
  return { button, root };
}

describe("LayersPanel add page", () => {
  it("is disabled when the viewer cannot add pages", async () => {
    const { button, root } = await renderScreens(undefined);
    expect(button?.disabled).toBe(true);
    root.unmount();
  });

  it("adds a page for an editor", async () => {
    const onAddPage = vi.fn();
    const { button, root } = await renderScreens(onAddPage);
    expect(button?.disabled).toBe(false);
    await act(async () => {
      button?.click();
    });
    expect(onAddPage).toHaveBeenCalledOnce();
    root.unmount();
  });
});

function required<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected element to render");
  return value;
}

describe("LayersPanel section heads", () => {
  async function renderPanel() {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <LayersPanel
          pages={[
            { id: "s1", name: "Home" },
            { id: "s2", name: "Pricing" },
          ]}
          activePageId="s1"
          layers={[{ id: "l1", name: "Hero", type: "element" }]}
          selectedIds={[]}
          expandedIds={[]}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onExpandedIdsChange={() => {}}
          onSelectionChange={() => {}}
          onToggleHidden={() => {}}
        />,
      );
    });
    const toggle = (label: string) =>
      required(
        Array.from(
          host.querySelectorAll<HTMLButtonElement>("button[aria-expanded]"),
        ).find((button) => button.textContent === label),
      );
    return { host, root, toggle };
  }

  it("lists the design's pages under a Pages head", async () => {
    const { host, root, toggle } = await renderPanel();
    expect(toggle("layersPanel.pages")).not.toBeNull();
    expect(host.textContent).not.toContain("layersPanel.allScreens");
    const pages = host.querySelectorAll<HTMLElement>(
      "[data-screen-section] .design-file-panel-page",
    );
    expect(Array.from(pages, (row) => row.textContent)).toEqual([
      "Home",
      "Pricing",
    ]);
    expect(pages[0]?.getAttribute("aria-current")).toBe("page");
    expect(pages[1]?.hasAttribute("aria-current")).toBe(false);
    root.unmount();
  });

  it("folds each section from its head", async () => {
    const { host, root, toggle } = await renderPanel();
    const screens = toggle("layersPanel.pages");
    expect(screens.getAttribute("aria-expanded")).toBe("true");
    await act(async () => screens.click());
    expect(screens.getAttribute("aria-expanded")).toBe("false");
    expect(
      host.querySelector("[data-screen-section] .design-file-panel-pages")
        ?.parentElement?.hidden,
    ).toBe(true);
    expect(host.querySelector("[data-screen-section-resizer]")).toBeNull();

    const layers = toggle("layersPanel.title");
    await act(async () => layers.click());
    expect(layers.getAttribute("aria-expanded")).toBe("false");
    expect(host.querySelector('[role="tree"]')?.closest("[hidden]")).not.toBe(
      null,
    );
    root.unmount();
  });
});
