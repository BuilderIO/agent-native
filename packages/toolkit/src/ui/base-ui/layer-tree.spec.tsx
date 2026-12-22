// @vitest-environment jsdom
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createRef } from "react";
import { createPortal } from "react-dom";
import { afterEach, expect, it, vi } from "vitest";

import { LayerTree, type LayerTreeHandle } from "./layer-tree.js";

afterEach(cleanup);

const items = [
  { id: "page", parentId: null, name: "Page", container: true },
  { id: "card", parentId: "page", name: "Card", container: true },
  { id: "title", parentId: "card", name: "Title" },
  { id: "footer", parentId: null, name: "Footer" },
];
const props = {
  items,
  onItemsChange: vi.fn(),
  getActionLabel: (action: string) => action,
};

it("exposes the tree element and releases replaced host refs", () => {
  const ref = createRef<HTMLDivElement>();
  const cleanupRef = vi.fn();
  const attach = vi.fn(() => cleanupRef);
  const view = render(<LayerTree {...props} ref={ref} />);
  const tree = screen.getByRole("tree");
  expect(ref.current).toBe(tree);
  view.rerender(<LayerTree {...props} ref={attach} />);
  expect(ref.current).toBeNull();
  expect(attach).toHaveBeenCalledWith(tree);
  view.unmount();
  expect(cleanupRef).toHaveBeenCalledOnce();
});

it("keeps keyboard focus on the visible ancestor after a controlled collapse", () => {
  const view = render(<LayerTree {...props} expanded={["page", "card"]} />);
  screen.getByRole("treeitem", { name: "Title" }).focus();
  view.rerender(<LayerTree {...props} expanded={["page"]} />);
  expect(document.activeElement).toBe(
    screen.getByRole("treeitem", { name: "Card" }),
  );
});

it("preserves external focus when filtering removes the old active row", () => {
  const tree = (visible: typeof items) => (
    <>
      <button>Filter</button>
      <LayerTree {...props} items={visible} expanded={["page", "card"]} />
    </>
  );
  const view = render(tree(items));
  screen.getByRole("treeitem", { name: "Title" }).focus();
  const filter = screen.getByRole("button", { name: "Filter" });
  filter.focus();
  view.rerender(tree([items[3]]));
  expect(document.activeElement).toBe(filter);
});

it("retains a keyboard entry point through deletion and repopulation", () => {
  const view = render(<LayerTree {...props} expanded={["page", "card"]} />);
  screen.getByRole("treeitem", { name: "Title" }).focus();
  view.rerender(
    <LayerTree
      {...props}
      items={items.filter((item) => item.id !== "title")}
      expanded={["page", "card"]}
    />,
  );
  expect(document.activeElement).toBe(
    screen.getByRole("treeitem", { name: "Footer" }),
  );
  view.rerender(<LayerTree {...props} items={[]} />);
  expect(document.activeElement).toBe(screen.getByRole("tree"));
  view.rerender(<LayerTree {...props} items={[items[0]]} />);
  expect(document.activeElement).toBe(
    screen.getByRole("treeitem", { name: "Page" }),
  );
});

it("cycles through names beginning with a supplementary Unicode character", () => {
  const layers = ["Page", "🟢 Ready", "🟢 Approved"].map((name) => ({
    id: name,
    parentId: null,
    name,
  }));
  render(<LayerTree {...props} items={layers} />);
  const [page, ready, approved] = screen.getAllByRole("treeitem");
  page.focus();
  fireEvent.keyDown(page, { key: "🟢" });
  expect(document.activeElement).toBe(ready);
  fireEvent.keyDown(ready, { key: "🟢" });
  expect(document.activeElement).toBe(approved);
});

it("cycles through canonically equivalent layer names without changing selection", () => {
  const layers = ["Page", "E\u0301tudes", "Écran"].map((name) => ({
    id: name,
    parentId: null,
    name,
  }));
  render(<LayerTree {...props} items={layers} defaultSelection={["Page"]} />);
  const [page, first, second] = screen.getAllByRole("treeitem");
  page.focus();
  fireEvent.keyDown(page, { key: "é" });
  expect(document.activeElement).toBe(first);
  fireEvent.keyDown(first, { key: "e\u0301" });
  expect(document.activeElement).toBe(second);
  expect(page.getAttribute("aria-selected")).toBe("true");
});

it.each([{ ctrlKey: true }, { metaKey: true }])(
  "selects the expanded rows in document order with %o+A",
  (modifier) => {
    const change = vi.fn();
    const layers = items.map((item) => ({
      ...item,
      locked: item.id === "footer",
    }));
    render(
      <LayerTree
        {...props}
        items={layers}
        defaultExpanded={["page"]}
        onSelectionChange={change}
      />,
    );
    const card = screen.getByRole("treeitem", { name: "Card" });
    act(() => card.focus());
    expect(fireEvent.keyDown(card, { key: "a", ...modifier })).toBe(false);
    expect(change).toHaveBeenCalledWith(["page", "card", "footer"]);
    expect(document.activeElement).toBe(card);
    fireEvent.keyDown(card, { key: "A", ...modifier });
    expect(change).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(card, { key: "F2" });
    expect(
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "a", ...modifier }),
    ).toBe(true);
    expect(change).toHaveBeenCalledTimes(1);
  },
);

it("accepts AltGraph characters without capturing application shortcuts", () => {
  const layers = ["Page", "@mentions", "@notifications"].map((name) => ({
    id: name,
    parentId: null,
    name,
  }));
  render(<LayerTree {...props} items={layers} defaultSelection={["Page"]} />);
  const [page, mentions, notifications] = screen.getAllByRole("treeitem");
  const chord = { key: "@", ctrlKey: true, altKey: true };
  act(() => page.focus());
  expect(fireEvent.keyDown(page, chord)).toBe(true);
  expect(document.activeElement).toBe(page);
  const character = { ...chord, modifierAltGraph: true };
  expect(fireEvent.keyDown(page, character)).toBe(false);
  expect(document.activeElement).toBe(mentions);
  fireEvent.keyDown(mentions, character);
  expect(document.activeElement).toBe(notifications);
  expect(page.getAttribute("aria-selected")).toBe("true");
});

it("leaves modified reorder shortcuts and canceled key events to the host", () => {
  const onItemsChange = vi.fn();
  const { rerender } = render(
    <LayerTree
      {...props}
      expanded={["page", "card"]}
      onItemsChange={onItemsChange}
    />,
  );
  const title = screen.getByRole("treeitem", { name: "Title" });
  title.focus();
  for (const modifier of [
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
  ]) {
    expect(
      fireEvent.keyDown(title, { key: "ArrowLeft", altKey: true, ...modifier }),
    ).toBe(true);
  }
  expect(onItemsChange).not.toHaveBeenCalled();
  rerender(
    <div onKeyDownCapture={(e) => e.preventDefault()}>
      <LayerTree
        {...props}
        expanded={["page", "card"]}
        onItemsChange={onItemsChange}
      />
    </div>,
  );
  fireEvent.keyDown(screen.getByRole("treeitem", { name: "Title" }), {
    key: "ArrowLeft",
    altKey: true,
  });
  expect(onItemsChange).not.toHaveBeenCalled();
});

it("respects a host-canceled rename key and consumes Escape when canceling the draft", () => {
  const onItemsChange = vi.fn();
  const hostShortcut = vi.fn();
  render(
    <div
      onKeyDownCapture={(event) => {
        if (event.key === "Enter") event.preventDefault();
      }}
      onKeyDown={hostShortcut}
    >
      <LayerTree
        {...props}
        expanded={["page", "card"]}
        onItemsChange={onItemsChange}
      />
    </div>,
  );
  const title = screen.getByRole("treeitem", { name: "Title" });
  fireEvent.keyDown(title, { key: "F2" });
  const input = screen.getByRole<HTMLInputElement>("textbox");
  fireEvent.change(input, { target: { value: "Draft" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe("Draft");
  hostShortcut.mockClear();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(document.activeElement).toBe(title);
  expect(hostShortcut).not.toHaveBeenCalled();
  expect(onItemsChange).not.toHaveBeenCalled();
});

it.each(["document", "shadow"] as const)(
  "returns focus to the row and discards a draft when its parent becomes locked in a %s root",
  (mode) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root =
      mode === "shadow" ? host.attachShadow({ mode: "open" }) : document;
    const container = document.createElement("div");
    (mode === "shadow" ? root : host).append(container);
    const controls = within(container);
    const onItemsChange = vi.fn();
    const tree = (locked: boolean) => (
      <LayerTree
        {...props}
        items={items.map((item) =>
          item.id === "card" ? { ...item, locked } : item,
        )}
        expanded={["page", "card"]}
        onItemsChange={onItemsChange}
      />
    );
    const view = render(tree(false), { container });
    const title = controls.getByRole("treeitem", { name: "Title" });
    title.focus();
    fireEvent.keyDown(title, { key: "F2" });
    const editor = controls.getByRole("textbox");
    expect(root.activeElement).toBe(editor);
    fireEvent.change(editor, { target: { value: "Draft" } });
    view.rerender(tree(true));
    expect(controls.queryByRole("textbox")).toBeNull();
    expect(onItemsChange).not.toHaveBeenCalled();
    expect(root.activeElement).toBe(title);
    view.unmount();
    host.remove();
  },
);

it.each([false, true])(
  "preserves a host rename while editing (local draft: %s)",
  (hasDraft) => {
    const onItemsChange = vi.fn();
    const tree = (name: string) => (
      <LayerTree
        {...props}
        items={[{ id: "title", parentId: null, name }]}
        onItemsChange={onItemsChange}
      />
    );
    const view = render(tree("Title"));
    fireEvent.keyDown(screen.getByRole("treeitem"), { key: "F2" });
    const editor = screen.getByRole<HTMLInputElement>("textbox");
    if (hasDraft) fireEvent.change(editor, { target: { value: "My title" } });
    view.rerender(tree("Updated title"));
    expect(editor.value).toBe(hasDraft ? "My title" : "Updated title");
    if (hasDraft) fireEvent.keyDown(editor, { key: "Enter" });
    else fireEvent.blur(editor);
    expect(onItemsChange.mock.calls).toEqual(
      hasDraft ? [[[{ id: "title", parentId: null, name: "My title" }]]] : [],
    );
  },
);

it("withdraws a drop target when the host locks the dragged layer", () => {
  const onItemsChange = vi.fn();
  const tree = (locked: boolean) => (
    <LayerTree
      {...props}
      items={items.map((item) =>
        item.id === "page" ? { ...item, locked } : item,
      )}
      onItemsChange={onItemsChange}
    />
  );
  const view = render(tree(false));
  const source = screen.getByRole("treeitem", { name: "Page" });
  const target = screen.getByRole("treeitem", { name: "Footer" });
  const dataTransfer = { setData: vi.fn() };
  fireEvent.dragStart(source, { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  expect(target.hasAttribute("data-drop")).toBe(true);
  view.rerender(tree(true));
  expect(target.hasAttribute("data-drop")).toBe(false);
  expect(fireEvent.dragOver(target, { dataTransfer })).toBe(true);
  fireEvent.drop(target, { dataTransfer });
  expect(onItemsChange).not.toHaveBeenCalled();
});

it("ignores external drops after a controlled collapse removes the drag source", () => {
  const onItemsChange = vi.fn();
  const tree = (expanded: string[]) => (
    <LayerTree {...props} expanded={expanded} onItemsChange={onItemsChange} />
  );
  const view = render(tree(["page", "card"]));
  const source = screen.getByRole("treeitem", { name: "Title" });
  const target = screen.getByRole("treeitem", { name: "Footer" });
  const dataTransfer = { setData: vi.fn() };
  fireEvent.dragStart(source, { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  expect(target.hasAttribute("data-drop")).toBe(true);
  view.rerender(tree([]));
  expect(source.isConnected).toBe(false);
  view.rerender(tree(["page", "card"]));
  expect(target.hasAttribute("data-drop")).toBe(false);
  expect(fireEvent.drop(target, { dataTransfer: {} })).toBe(true);
  expect(onItemsChange).not.toHaveBeenCalled();
});

it("keeps pointer events on custom controls and portal content out of row selection and rename", () => {
  const change = vi.fn();
  render(
    <LayerTree
      {...props}
      onSelectionChange={change}
      renderLabel={(item) =>
        item.id === "page" ? (
          <>
            <select aria-label="Layer style">
              <option>Default</option>
            </select>
            <span
              onClick={(event) => event.preventDefault()}
              onDoubleClick={(event) => event.preventDefault()}
            >
              Custom target
            </span>
            {createPortal(<span>Popup detail</span>, document.body)}
          </>
        ) : (
          item.name
        )
      }
    />,
  );
  for (const target of [
    screen.getByRole("combobox"),
    screen.getByText("Custom target"),
    screen.getByText("Popup detail"),
  ]) {
    fireEvent.click(target);
    fireEvent.doubleClick(target);
    expect(change).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).toBeNull();
  }
  fireEvent.click(screen.getByText("Footer"));
  expect(change).toHaveBeenCalledWith(["footer"]);
});

it("leaves a custom row action's drag data and drop behavior to its owner", () => {
  const onItemsChange = vi.fn();
  const onSelectionChange = vi.fn();
  render(
    <LayerTree
      {...props}
      onItemsChange={onItemsChange}
      onSelectionChange={onSelectionChange}
      renderActions={(item) => <a href={`#${item.id}`}>{item.name} details</a>}
    />,
  );
  const action = screen.getByRole("link", { name: "Page details" });
  const target = screen.getByRole("treeitem", { name: "Footer" });
  const dataTransfer = { setData: vi.fn() };
  fireEvent.dragStart(action, { dataTransfer });
  expect(dataTransfer.setData).not.toHaveBeenCalled();
  expect(onSelectionChange).not.toHaveBeenCalled();
  expect(fireEvent.dragOver(target, { dataTransfer })).toBe(true);
  fireEvent.drop(target, { dataTransfer });
  expect(onItemsChange).not.toHaveBeenCalled();
});

it("delivers fine scroll events without rendering the same row labels again", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  try {
    const layers = Array.from({ length: 1_000 }, (_, i) => ({
      id: String(i),
      name: "Layer " + i,
      parentId: null,
    }));
    const renderLabel = vi.fn((item: (typeof layers)[number]) => item.name);
    const onScroll = vi.fn();
    render(
      <LayerTree
        {...props}
        items={layers}
        viewportHeight={320}
        renderLabel={renderLabel}
        onScroll={onScroll}
      />,
    );
    const tree = screen.getByRole("tree");
    tree.scrollTop = 6400;
    fireEvent.scroll(tree);
    expect(screen.getByRole("treeitem", { name: "Layer 200" })).toBeTruthy();
    renderLabel.mockClear();
    onScroll.mockClear();
    for (let delta = 1; delta < 128; delta++) {
      tree.scrollTop = 6400 + delta;
      fireEvent.scroll(tree);
    }
    expect(renderLabel).not.toHaveBeenCalled();
    expect(onScroll).toHaveBeenCalledTimes(127);
    expect(screen.getByRole("treeitem", { name: "Layer 213" })).toBeTruthy();
    tree.scrollTop = 12800;
    fireEvent.scroll(tree);
    expect(screen.getByRole("treeitem", { name: "Layer 400" })).toBeTruthy();
    expect(screen.queryByRole("treeitem", { name: "Layer 200" })).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("reports the gesture behind each selection to the host and leaves the result to it", () => {
  const onItemSelect = vi.fn();
  const onSelectionChange = vi.fn();
  render(
    <LayerTree
      {...props}
      expanded={["page"]}
      selection={["card"]}
      onItemSelect={onItemSelect}
      onSelectionChange={onSelectionChange}
    />,
  );
  fireEvent.click(screen.getByText("Footer"), { shiftKey: true });
  expect(onItemSelect).toHaveBeenLastCalledWith({
    id: "footer",
    range: true,
    additive: false,
    source: "pointer",
  });
  fireEvent.click(screen.getByText("Card"), { metaKey: true });
  expect(onItemSelect).toHaveBeenLastCalledWith({
    id: "card",
    range: false,
    additive: true,
    source: "pointer",
  });
  const footer = screen.getByRole("treeitem", { name: "Footer" });
  fireEvent.keyDown(footer, { key: " ", shiftKey: true });
  expect(onItemSelect).toHaveBeenLastCalledWith({
    id: "footer",
    range: true,
    additive: false,
    source: "keyboard",
  });
  const card = screen.getByRole("treeitem", { name: "Card" });
  onItemSelect.mockClear();
  expect(fireEvent.keyDown(card, { key: "Enter" })).toBe(true);
  expect(onItemSelect).not.toHaveBeenCalled();
  expect(fireEvent.keyDown(card, { key: "a", ctrlKey: true })).toBe(true);
  expect(onSelectionChange).not.toHaveBeenCalled();
});

it("keeps heading rows out of selection while they still expand", () => {
  const onSelectionChange = vi.fn();
  const layers = [
    {
      id: "head",
      parentId: null,
      name: "Code",
      container: true,
      selectable: false,
    },
    { id: "child", parentId: "head", name: "Child" },
    { id: "after", parentId: null, name: "After" },
  ];
  render(
    <LayerTree
      {...props}
      items={layers}
      defaultExpanded={["head"]}
      onSelectionChange={onSelectionChange}
    />,
  );
  const head = screen.getByRole("treeitem", { name: "Code" });
  expect(head.hasAttribute("aria-selected")).toBe(false);
  expect(head.hasAttribute("draggable") && head.getAttribute("draggable")).toBe(
    "false",
  );
  fireEvent.click(head);
  expect(onSelectionChange).not.toHaveBeenCalled();
  act(() => head.focus());
  fireEvent.keyDown(head, { key: "ArrowDown" });
  fireEvent.keyDown(screen.getByRole("treeitem", { name: "Child" }), {
    key: "ArrowDown",
    shiftKey: true,
  });
  expect(onSelectionChange).toHaveBeenLastCalledWith(["child", "after"]);
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  try {
    fireEvent.keyDown(head, { key: "ArrowLeft" });
    expect(screen.queryByRole("treeitem", { name: "Child" })).toBeNull();
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  }
});

it("shows a disclosure for pending children and can hide it on empty containers", () => {
  const layers = [
    { id: "empty", parentId: null, name: "Empty", container: true },
    {
      id: "pending",
      parentId: null,
      name: "Pending",
      container: true,
      childrenPending: true,
    },
  ];
  const view = render(<LayerTree {...props} items={layers} />);
  expect(screen.getAllByRole("button", { name: "expand" })).toHaveLength(2);
  view.rerender(
    <LayerTree {...props} items={layers} showEmptyDisclosure={false} />,
  );
  expect(
    screen
      .getByRole("treeitem", { name: "Empty" })
      .hasAttribute("aria-expanded"),
  ).toBe(false);
  expect(screen.getAllByRole("button", { name: "expand" })).toHaveLength(1);
  fireEvent.keyDown(screen.getByRole("treeitem", { name: "Pending" }), {
    key: "ArrowRight",
  });
  expect(
    screen
      .getByRole("treeitem", { name: "Pending" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
});

it("expands or collapses a whole subtree from the disclosure with Alt", () => {
  const onExpandedChange = vi.fn();
  const layers = [
    { id: "a", parentId: null, name: "A", container: true },
    { id: "b", parentId: "a", name: "B", container: true },
    { id: "c", parentId: "b", name: "C" },
    { id: "d", parentId: "a", name: "D" },
  ];
  const view = render(
    <LayerTree
      {...props}
      items={layers}
      expanded={["x"]}
      onExpandedChange={onExpandedChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "expand" }), {
    altKey: true,
  });
  expect(onExpandedChange).toHaveBeenLastCalledWith(["x", "a", "b"]);
  view.rerender(
    <LayerTree
      {...props}
      items={layers}
      expanded={["x", "a", "b"]}
      onExpandedChange={onExpandedChange}
    />,
  );
  const collapse = screen.getAllByRole("button", { name: "collapse" }).at(0);
  if (!collapse) throw new Error("no collapse button");
  fireEvent.click(collapse, { altKey: true });
  expect(onExpandedChange).toHaveBeenLastCalledWith(["x"]);
});

it("reports hover, leave and context menu gestures with the row's layer", () => {
  const onItemHover = vi.fn();
  const onItemLeave = vi.fn();
  const onItemContextMenu = vi.fn();
  render(
    <LayerTree
      {...props}
      onItemHover={onItemHover}
      onItemLeave={onItemLeave}
      onItemContextMenu={onItemContextMenu}
    />,
  );
  const page = screen.getByRole("treeitem", { name: "Page" });
  fireEvent.mouseEnter(page);
  expect(onItemHover).toHaveBeenCalledWith(items[0]);
  fireEvent.mouseLeave(page);
  expect(onItemLeave).toHaveBeenCalledWith(items[0]);
  fireEvent.contextMenu(page);
  expect(onItemContextMenu).toHaveBeenCalledWith(items[0], expect.anything());
});

it("hands renames, visibility and locks to onItemChange instead of rewriting the list", () => {
  const onItemChange = vi.fn();
  const onItemsChange = vi.fn();
  render(
    <LayerTree
      {...props}
      onItemsChange={onItemsChange}
      onItemChange={onItemChange}
    />,
  );
  const page = screen.getByRole("treeitem", { name: "Page" });
  fireEvent.click(within(page).getByRole("button", { name: "hide" }));
  fireEvent.click(within(page).getByRole("button", { name: "lock" }));
  fireEvent.keyDown(page, { key: "F2" });
  const editor = screen.getByRole<HTMLInputElement>("textbox");
  fireEvent.change(editor, { target: { value: "Home" } });
  fireEvent.keyDown(editor, { key: "Enter" });
  expect(onItemChange.mock.calls).toEqual([
    [items[0], { hidden: true }],
    [items[0], { locked: true }],
    [items[0], { name: "Home" }],
  ]);
  expect(onItemsChange).not.toHaveBeenCalled();
});

it("toggles on mouse down and applies the same value to rows the pointer crosses", () => {
  const onItemChange = vi.fn();
  render(<LayerTree {...props} onItemChange={onItemChange} />);
  const page = screen.getByRole("treeitem", { name: "Page" });
  const footer = screen.getByRole("treeitem", { name: "Footer" });
  const eye = within(page).getByRole("button", { name: "hide" });
  const footerEye = within(footer).getByRole("button", { name: "hide" });
  vi.spyOn(footerEye, "getBoundingClientRect").mockReturnValue(
    new DOMRect(10, 0, 20, 20),
  );
  fireEvent.mouseDown(eye);
  expect(onItemChange).toHaveBeenCalledTimes(1);
  expect(page.getAttribute("draggable")).toBe("false");
  fireEvent.mouseEnter(footer, { clientX: 100 });
  expect(onItemChange).toHaveBeenCalledTimes(1);
  fireEvent.mouseMove(footer, { clientX: 20 });
  expect(onItemChange).toHaveBeenLastCalledWith(items[3], { hidden: true });
  fireEvent.mouseUp(window);
  expect(page.getAttribute("draggable")).toBe("true");
  fireEvent.click(eye, { detail: 1 });
  expect(onItemChange).toHaveBeenCalledTimes(2);
});

it("lets the host resolve drops, vetoing and marking them with the Alt key", () => {
  const onMove = vi.fn();
  const onDropTargetChange = vi.fn();
  const canMove = vi.fn(
    (move: { targetId: string }) => move.targetId !== "title",
  );
  render(
    <LayerTree
      {...props}
      onItemsChange={undefined}
      expanded={["page", "card"]}
      onMove={onMove}
      canMove={canMove}
      getDropPlacement={() => "before"}
      onDropTargetChange={onDropTargetChange}
    />,
  );
  const source = screen.getByRole("treeitem", { name: "Footer" });
  const target = screen.getByRole("treeitem", { name: "Card" });
  const vetoed = screen.getByRole("treeitem", { name: "Title" });
  const dataTransfer = { setData: vi.fn() };
  fireEvent.dragStart(source, { dataTransfer });
  fireEvent.dragOver(vetoed, { dataTransfer });
  expect(vetoed.hasAttribute("data-drop")).toBe(false);
  const withAlt = (event: Event) =>
    Object.defineProperty(event, "altKey", { value: true });
  fireEvent(target, withAlt(createEvent.dragOver(target, { dataTransfer })));
  expect(target.getAttribute("data-drop")).toBe("before");
  expect(onDropTargetChange).toHaveBeenLastCalledWith({
    id: "card",
    placement: "before",
  });
  fireEvent(target, withAlt(createEvent.drop(target, { dataTransfer })));
  expect(onMove).toHaveBeenCalledWith({
    ids: ["footer"],
    targetId: "card",
    placement: "before",
    duplicate: true,
  });
  expect(onDropTargetChange).toHaveBeenLastCalledWith(null);
});

it("routes keyboard and row actions through the host move policy and retains focus", () => {
  const onMove = vi.fn();
  const onItemsChange = vi.fn();
  const tree = (allowed: boolean) => (
    <LayerTree
      {...props}
      onItemsChange={onItemsChange}
      onMove={onMove}
      canMove={({ placement }) => allowed && placement === "inside"}
      renderActions={(item, commands) => (
        <button
          type="button"
          disabled={!commands.canMove("in")}
          onClick={() => commands.move("in")}
        >
          Indent {item.name}
        </button>
      )}
    />
  );
  const { rerender } = render(tree(false));
  const footer = screen.getByRole("treeitem", { name: "Footer" });
  const indent = screen.getByRole<HTMLButtonElement>("button", {
    name: "Indent Footer",
  });
  footer.scrollIntoView = vi.fn();
  act(() => footer.focus());
  fireEvent.keyDown(footer, { key: "ArrowRight", altKey: true });
  expect(indent.disabled).toBe(true);
  expect(onMove).not.toHaveBeenCalled();
  expect(
    screen
      .getByRole("treeitem", { name: "Page" })
      .getAttribute("aria-expanded"),
  ).toBe("false");
  rerender(tree(true));
  expect(indent.disabled).toBe(false);
  fireEvent.keyDown(footer, { key: "ArrowUp", altKey: true });
  expect(onMove).not.toHaveBeenCalled();
  fireEvent.keyDown(footer, { key: "ArrowRight", altKey: true });
  const intent = {
    ids: ["footer"],
    targetId: "page",
    placement: "inside",
    duplicate: false,
  };
  expect(onMove).toHaveBeenCalledExactlyOnceWith(intent);
  expect(document.activeElement).toBe(footer);
  expect(
    screen
      .getByRole("treeitem", { name: "Page" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  act(() => indent.focus());
  fireEvent.click(indent);
  expect(onMove).toHaveBeenCalledTimes(2);
  expect(onMove).toHaveBeenLastCalledWith(intent);
  expect(document.activeElement).toBe(footer);
  expect(onItemsChange).not.toHaveBeenCalled();
});

it("reports the dragged ids so the host can set a drag image", () => {
  const onItemDragStart = vi.fn();
  render(
    <LayerTree
      {...props}
      selection={["page", "footer"]}
      onItemDragStart={onItemDragStart}
    />,
  );
  fireEvent.dragStart(screen.getByRole("treeitem", { name: "Footer" }), {
    dataTransfer: { setData: vi.fn() },
  });
  expect(onItemDragStart).toHaveBeenCalledWith(expect.anything(), [
    "page",
    "footer",
  ]);
});

it("moves a rename to the sibling the host picks when Tab is pressed", () => {
  const onRenamingChange = vi.fn();
  const onItemChange = vi.fn();
  const renameSibling = vi.fn((_item: unknown, step: number) =>
    step === 1 ? "footer" : null,
  );
  const view = render(
    <LayerTree
      {...props}
      renaming="page"
      onRenamingChange={onRenamingChange}
      onItemChange={onItemChange}
      renameSibling={renameSibling}
    />,
  );
  const editor = screen.getByRole<HTMLInputElement>("textbox");
  expect(document.activeElement).toBe(editor);
  fireEvent.change(editor, { target: { value: "Home" } });
  expect(fireEvent.keyDown(editor, { key: "Tab", shiftKey: true })).toBe(true);
  expect(onRenamingChange).not.toHaveBeenCalled();
  expect(fireEvent.keyDown(editor, { key: "Tab" })).toBe(false);
  expect(onItemChange).toHaveBeenCalledWith(items[0], { name: "Home" });
  expect(onRenamingChange).toHaveBeenCalledWith("footer");
  view.rerender(
    <LayerTree
      {...props}
      renaming="footer"
      onRenamingChange={onRenamingChange}
      renameSibling={renameSibling}
    />,
  );
  expect(
    within(screen.getByRole("treeitem", { name: "Footer" })).getByRole(
      "textbox",
    ),
  ).toBeTruthy();
});

it("takes lock state per row when locks do not cascade", () => {
  const layers = [
    { id: "page", parentId: null, name: "Page", container: true, locked: true },
    { id: "card", parentId: "page", name: "Card" },
  ];
  const view = render(
    <LayerTree {...props} items={layers} defaultExpanded={["page"]} />,
  );
  const card = screen.getByRole("treeitem", { name: "Card" });
  expect(card.getAttribute("draggable")).toBe("false");
  expect(
    within(card).getByRole<HTMLButtonElement>("button", { name: "unlock" })
      .disabled,
  ).toBe(true);
  view.rerender(
    <LayerTree
      {...props}
      items={layers}
      defaultExpanded={["page"]}
      cascadeLocks={false}
    />,
  );
  expect(card.getAttribute("draggable")).toBe("true");
  expect(
    within(card).getByRole<HTMLButtonElement>("button", { name: "lock" })
      .disabled,
  ).toBe(false);
});

it("lets the host decorate rows, override rename and hide toggles per layer", () => {
  const layers = [
    {
      id: "a",
      parentId: null,
      name: "A",
      renamable: true,
      locked: true,
      lockable: false,
    },
    { id: "b", parentId: null, name: "B", hideable: false },
  ];
  render(
    <LayerTree
      {...props}
      items={layers}
      getRowProps={(item) => ({
        className: "host-row",
        "data-host-id": item.id,
      })}
    />,
  );
  const a = screen.getByRole("treeitem", { name: "A" });
  expect(a.classList.contains("layer-tree-row")).toBe(true);
  expect(a.classList.contains("host-row")).toBe(true);
  expect(a.getAttribute("data-host-id")).toBe("a");
  fireEvent.keyDown(a, { key: "F2" });
  expect(screen.getByRole("textbox")).toBeTruthy();
  expect(within(a).queryByRole("button", { name: /lock/ })).toBeNull();
  expect(
    within(screen.getByRole("treeitem", { name: "B" })).queryByRole("button", {
      name: "hide",
    }),
  ).toBeNull();
});

it("exposes focus and reveal for rows outside the mounted window", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  try {
    const layers = Array.from({ length: 1_000 }, (_, i) => ({
      id: String(i),
      name: "Layer " + i,
      parentId: null,
    }));
    const handle = createRef<LayerTreeHandle>();
    render(
      <LayerTree
        {...props}
        items={layers}
        viewportHeight={320}
        handle={handle}
      />,
    );
    expect(screen.queryByRole("treeitem", { name: "Layer 700" })).toBeNull();
    act(() => handle.current?.focusItem("700"));
    const row = screen.getByRole("treeitem", { name: "Layer 700" });
    expect(document.activeElement).toBe(row);
    act(() => handle.current?.revealItem("20"));
    expect(screen.getByRole("treeitem", { name: "Layer 20" })).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});
