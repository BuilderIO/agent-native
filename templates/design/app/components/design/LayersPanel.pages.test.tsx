// @vitest-environment happy-dom

import { act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LayersPanel } from "./LayersPanel";
import { mockTreeLayout } from "./LayersPanel.test-utils";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

beforeEach(() => mockTreeLayout());
afterEach(() => vi.restoreAllMocks());

async function renderPanel(props: Partial<ComponentProps<typeof LayersPanel>>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <LayersPanel
        pages={[
          { id: "p1", name: "Home" },
          { id: "p2", name: "Docs" },
        ]}
        activePageId="p1"
        layers={[
          { id: "f", name: "Hero", type: "frame" },
          { id: "t", name: "Title", type: "text" },
        ]}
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
  return { host, root };
}

async function press(element: Element | null | undefined) {
  await act(async () => {
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
      element?.dispatchEvent(
        new MouseEvent(type, { bubbles: true, button: 0 }),
      );
    }
    (element as HTMLElement | null | undefined)?.click();
  });
}

const menuItem = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (item) => item.textContent === name,
  );

describe("LayersPanel pages", () => {
  it("offers Blank page and From your app on the add button", async () => {
    const onAddPage = vi.fn();
    const onAddPageFromApp = vi.fn();
    const { host, root } = await renderPanel({ onAddPage, onAddPageFromApp });
    await press(host.querySelector('[data-layers-panel-action="add-page"]'));
    await press(menuItem("layersPanel.blankPage"));
    expect(onAddPage).toHaveBeenCalledOnce();
    await press(host.querySelector('[data-layers-panel-action="add-page"]'));
    await press(menuItem("layersPanel.pageFromApp"));
    expect(onAddPageFromApp).toHaveBeenCalledOnce();
    root.unmount();
  });

  it("switches page on click", async () => {
    const onPageSelect = vi.fn();
    const { host, root } = await renderPanel({ onPageSelect });
    const rows = host.querySelectorAll<HTMLElement>(".design-file-panel-page");
    await press(rows[1]);
    expect(onPageSelect).toHaveBeenCalledWith("p2");
    root.unmount();
  });

  it("renames a page on double click", async () => {
    const onRenamePage = vi.fn();
    const { host, root } = await renderPanel({ onRenamePage });
    const row = host
      .querySelectorAll<HTMLElement>(".design-file-panel-page")
      .item(1);
    await act(async () => {
      row.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    });
    const input = host.querySelector<HTMLInputElement>(
      ".design-file-panel-page-rename input, input.design-file-panel-page-rename",
    );
    expect(input?.value).toBe("Docs");
    root.unmount();
  });

  it("filters layers by type", async () => {
    const { host, root } = await renderPanel({});
    await press(host.querySelector('[data-layers-panel-action="filter"]'));
    const text = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]'),
    ).find((item) => item.textContent === "layersPanel.filterText");
    await press(text);
    const names = Array.from(host.querySelectorAll('[role="treeitem"]')).map(
      (row) => row.textContent,
    );
    expect(names.some((name) => name.includes("Title"))).toBe(true);
    expect(names.some((name) => name.includes("Hero"))).toBe(false);
    root.unmount();
  });
});
