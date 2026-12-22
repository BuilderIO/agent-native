// @vitest-environment happy-dom
// oracle-change: the add button creates a blank page directly; the From your app menu item was removed with the page-creates-a-screen flow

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

describe("LayersPanel pages", () => {
  it("adds a blank page from the add button", async () => {
    const onAddPage = vi.fn();
    const { host, root } = await renderPanel({ onAddPage });
    await press(host.querySelector('[data-layers-panel-action="add-page"]'));
    expect(onAddPage).toHaveBeenCalledOnce();
    root.unmount();
  });

  it("switches page on click", async () => {
    const onPageSelect = vi.fn();
    const { host, root } = await renderPanel({ onPageSelect });
    const rows = host.querySelectorAll<HTMLElement>(".design-file-panel-page");
    expect(rows[1]?.getAttribute("draggable")).toBe("false");
    await press(rows[1]);
    expect(onPageSelect).toHaveBeenCalledWith("p2");
    root.unmount();
  });

  it("previews the drop edge and only saves a changed page order on drop", async () => {
    const onReorderPages = vi.fn();
    const onPageSelect = vi.fn();
    const { host, root } = await renderPanel({
      pages: [
        { id: "p1", name: "Home" },
        { id: "p2", name: "Docs" },
        { id: "p3", name: "Images" },
      ],
      onReorderPages,
      onPageSelect,
    });
    const rows = host.querySelectorAll<HTMLButtonElement>(
      "button.design-file-panel-page",
    );
    const source = rows.item(0);
    const target = rows.item(1);
    vi.spyOn(target, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 100, 200, 32),
    );
    const dataTransfer = new DataTransfer();
    const drag = async (row: HTMLElement, type: string, clientY = 124) => {
      await act(async () => {
        row.dispatchEvent(
          Object.assign(
            new MouseEvent(type, { bubbles: true, cancelable: true, clientY }),
            { dataTransfer },
          ),
        );
      });
    };
    expect(source.getAttribute("draggable")).toBe("true");
    await drag(source, "dragstart");
    await drag(target, "dragover", 104);
    expect(target.dataset.drop).toBeUndefined();
    await drag(target, "dragover");
    expect(target.dataset.drop).toBe("after");
    expect(onReorderPages).not.toHaveBeenCalled();
    await drag(target, "drop");
    expect(onReorderPages).toHaveBeenCalledExactlyOnceWith(["p2", "p1", "p3"]);
    expect(target.dataset.drop).toBeUndefined();
    expect(onPageSelect).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it("drops the dragged selection onto another page without reordering pages", async () => {
    const onMoveLayersToPage = vi.fn();
    const onReorderPages = vi.fn();
    const { host, root } = await renderPanel({
      onMoveLayersToPage,
      canMoveLayersToPage: () => true,
      onMoveLayer: vi.fn(),
      onReorderPages,
      selectedIds: ["f", "t"],
    });
    const source = host.querySelector<HTMLElement>('[data-layer-node-id="t"]');
    if (!source) throw new Error("Missing layer row");
    const pageRows = host.querySelectorAll<HTMLButtonElement>(
      "button.design-file-panel-page",
    );
    const home = pageRows.item(0);
    const docs = pageRows.item(1);
    const dataTransfer = new DataTransfer();
    const drag = async (element: HTMLElement, type: string) => {
      await act(async () => {
        element.dispatchEvent(
          Object.assign(
            new MouseEvent(type, {
              bubbles: true,
              cancelable: true,
              clientY: 16,
            }),
            { dataTransfer },
          ),
        );
      });
    };
    await drag(docs, "dragover");
    expect(docs.dataset.drop).toBeUndefined();
    await drag(source, "dragstart");
    await drag(home, "dragover");
    expect(home.dataset.drop).toBeUndefined();
    await drag(docs, "dragover");
    expect(docs.dataset.drop).toBe("inside");
    await drag(source, "dragend");
    expect(docs.dataset.drop).toBeUndefined();
    expect(onMoveLayersToPage).not.toHaveBeenCalled();
    await drag(source, "dragstart");
    await drag(docs, "dragover");
    await drag(docs, "drop");
    expect(onMoveLayersToPage).toHaveBeenCalledExactlyOnceWith(
      ["f", "t"],
      "p2",
    );
    expect(docs.dataset.drop).toBeUndefined();
    expect(onReorderPages).not.toHaveBeenCalled();
    await act(async () => root.unmount());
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

  it("moves the focused page and keeps delete shortcuts out of rename inputs", async () => {
    const onReorderPages = vi.fn();
    const onDeletePage = vi.fn();
    const { host, root } = await renderPanel({
      onReorderPages,
      onDeletePage,
      onRenamePage: vi.fn(),
    });
    const rows = host.querySelectorAll<HTMLElement>(
      "button.design-file-panel-page",
    );
    const key = async (target: Element, value: string, ctrlKey = false) => {
      await act(async () => {
        target.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: value,
            ctrlKey,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    };
    await key(rows.item(0), "[");
    expect(onReorderPages).not.toHaveBeenCalled();
    await key(rows.item(1), "[", true);
    expect(onReorderPages).toHaveBeenCalledWith(["p2", "p1"]);
    await key(rows.item(1), "r", true);
    const input = host.querySelector<HTMLInputElement>(
      "[data-screen-section] input",
    );
    if (!input) throw new Error("Missing page rename field");
    expect(input.value).toBe("Docs");
    await key(input, "Backspace");
    expect(onDeletePage).not.toHaveBeenCalled();
    await act(async () => root.unmount());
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
