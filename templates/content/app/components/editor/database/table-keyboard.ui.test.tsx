// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { focus, press, renderUi, typeInto } from "@/test-utils/render-ui";

import { readCellEditText } from "./cell-edit-intent";
import {
  DatabaseTableKeyboard,
  type DatabaseKeyboardCell,
} from "./table-keyboard";

const COLUMNS = ["name", "status", "notes", "done"] as const;

type Handlers = {
  save: ReturnType<typeof vi.fn<(rowId: string, text: string) => boolean>>;
  toggle: ReturnType<typeof vi.fn<(rowId: string) => void>>;
  openList: ReturnType<typeof vi.fn<(rowId: string) => void>>;
  onOpen: ReturnType<typeof vi.fn<(rowId: string) => void>>;
};

function handlers(): Handlers {
  return {
    save: vi.fn<(rowId: string, text: string) => boolean>(() => true),
    toggle: vi.fn<(rowId: string) => void>(),
    openList: vi.fn<(rowId: string) => void>(),
    onOpen: vi.fn<(rowId: string) => void>(),
  };
}

function Table({
  rowIds,
  enabled = true,
  readOnly = false,
  on,
}: {
  rowIds: string[];
  enabled?: boolean;
  readOnly?: boolean;
  on: Handlers;
}) {
  function resolveCell(rowId: string, columnId: string): DatabaseKeyboardCell {
    if (readOnly) return { kind: "read" };
    if (columnId === "status") {
      return {
        kind: "popover",
        documentId: rowId,
        propertyId: "status",
        acceptsText: true,
      };
    }
    if (columnId === "done") {
      return { kind: "toggle", checked: false, toggle: () => on.toggle(rowId) };
    }
    return {
      kind: "text",
      value: columnId === "name" ? `Page ${rowId}` : "",
      multiline: columnId === "notes",
      save: (text) => on.save(rowId, text),
    };
  }

  return (
    <>
      <button type="button">Before</button>
      <DatabaseTableKeyboard
        enabled={enabled}
        columnName={(columnId) => columnId}
        resolveCell={resolveCell}
        onOpen={on.onOpen}
      >
        {rowIds.map((id) => (
          <div
            key={id}
            data-database-row-key={`:${id}`}
            data-database-row-id={id}
          >
            <div data-table-column="name">
              <button type="button">{`Page ${id}`}</button>
            </div>
            <div data-table-column="status">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => on.openList(id)}
              >
                Todo
              </button>
            </div>
            <div data-table-column="notes" />
            <div data-table-column="done" />
          </div>
        ))}
        <button type="button" data-database-new-row="">
          New page
        </button>
      </DatabaseTableKeyboard>
      <button type="button">After</button>
    </>
  );
}

function cursor() {
  const element = document.querySelector<HTMLTextAreaElement>(
    "[data-database-cell-cursor]",
  );
  if (!element) throw new Error("No cell cursor");
  return element;
}

function cursorCell() {
  const cell = cursor().parentElement;
  const row = cell?.closest<HTMLElement>("[data-database-row-id]");
  return `${row?.dataset.databaseRowId}:${cell?.dataset.tableColumn}`;
}

function button(label: string) {
  const found = Array.from(document.querySelectorAll("button")).find(
    (candidate) => candidate.textContent === label,
  );
  if (!found) throw new Error(`No button "${label}"`);
  return found;
}

async function enter(on: Handlers, rowIds = ["a", "b", "c"]) {
  renderUi(<Table rowIds={rowIds} on={on} />);
  await focus(button(`Page ${rowIds[0]}`));
}

describe("keyboard editing in collection tables", () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
      () => [new DOMRect(0, 0, 10, 10)] as unknown as DOMRectList,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("leaves the table exactly as it was when the lab is off", async () => {
    const on = handlers();
    renderUi(<Table rowIds={["a", "b"]} enabled={false} on={on} />);
    await focus(button("Page a"));
    await press(button("Page a"), "ArrowDown");

    expect(document.querySelector("[data-database-keyboard-rows]")).toBeNull();
    expect(document.querySelector("[data-database-cell-cursor]")).toBeNull();
    expect(document.activeElement).toBe(button("Page a"));
  });

  it("puts the cursor on the first cell when focus enters the rows", async () => {
    const on = handlers();
    await enter(on);

    expect(document.activeElement).toBe(cursor());
    expect(cursorCell()).toBe("a:name");
  });

  it("moves one cell per arrow and stops at the edges", async () => {
    const on = handlers();
    await enter(on);

    await press(cursor(), "ArrowUp");
    expect(cursorCell()).toBe("a:name");
    await press(cursor(), "ArrowLeft");
    expect(cursorCell()).toBe("a:name");

    await press(cursor(), "ArrowRight");
    expect(cursorCell()).toBe("a:status");
    await press(cursor(), "ArrowDown");
    expect(cursorCell()).toBe("b:status");

    for (let step = 0; step < COLUMNS.length + 2; step += 1) {
      await press(cursor(), "ArrowRight");
    }
    expect(cursorCell()).toBe("b:done");
    await press(cursor(), "ArrowDown");
    await press(cursor(), "ArrowDown");
    await press(cursor(), "ArrowDown");
    expect(cursorCell()).toBe("c:done");

    await press(cursor(), "Home");
    expect(cursorCell()).toBe("c:name");
    await press(cursor(), "End");
    expect(cursorCell()).toBe("c:done");
  });

  it("scrolls to the cell the cursor moves to, not the one it left", async () => {
    const on = handlers();
    await enter(on);
    const revealed: string[] = [];
    vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(
      function (this: Element) {
        revealed.push(this.getAttribute("data-table-column") ?? "");
      },
    );

    await press(cursor(), "ArrowRight");
    await press(cursor(), "ArrowDown");

    expect(revealed).toEqual(["status", "status"]);
    expect(cursorCell()).toBe("b:status");
  });

  it("keeps the first typed character, accents included, and saves on Enter", async () => {
    const on = handlers();
    await enter(on);
    await press(cursor(), "ArrowRight");
    await press(cursor(), "ArrowRight");
    expect(cursorCell()).toBe("a:notes");

    await typeInto(cursor(), "é");
    expect(cursor().value).toBe("é");
    await typeInto(cursor(), "été");
    await press(cursor(), "Enter");

    expect(on.save).toHaveBeenCalledWith("a", "été");
    expect(cursorCell()).toBe("b:notes");
  });

  it("adds a new line with Shift Enter in a long text cell", async () => {
    const on = handlers();
    await enter(on);
    await press(cursor(), "ArrowRight");
    await press(cursor(), "ArrowRight");
    await typeInto(cursor(), "one");

    await press(cursor(), "Enter", { shiftKey: true });
    expect(on.save).not.toHaveBeenCalled();
    expect(cursorCell()).toBe("a:notes");
  });

  it("edits a row's name with Enter", async () => {
    const on = handlers();
    await enter(on);

    await press(cursor(), "Enter");
    expect(cursor().value).toBe("Page a");
    await typeInto(cursor(), "Page a, renamed");
    await press(cursor(), "Tab");

    expect(on.save).toHaveBeenCalledWith("a", "Page a, renamed");
    expect(on.onOpen).not.toHaveBeenCalled();
    expect(cursorCell()).toBe("a:status");
  });

  it("saves and wraps between rows with Tab and Shift Tab", async () => {
    const on = handlers();
    await enter(on);
    await press(cursor(), "End");

    await press(cursor(), "Tab");
    expect(cursorCell()).toBe("b:name");
    await press(cursor(), "Tab", { shiftKey: true });
    expect(cursorCell()).toBe("a:done");

    await press(cursor(), "Home");
    await typeInto(cursor(), "x");
    await press(cursor(), "Tab");
    expect(on.save).toHaveBeenCalledWith("a", "x");
    expect(cursorCell()).toBe("a:status");
  });

  it("restores the old value on Escape, then steps out, then Tab leaves", async () => {
    const on = handlers();
    await enter(on);

    await typeInto(cursor(), "draft");
    await press(cursor(), "Escape");
    expect(on.save).not.toHaveBeenCalled();
    expect(cursor().value).toBe("");
    expect(cursorCell()).toBe("a:name");

    await press(cursor(), "Escape");
    const rows = document.querySelector<HTMLElement>(
      "[data-database-keyboard-rows]",
    );
    expect(document.activeElement).toBe(rows);

    await press(rows as HTMLElement, "Tab");
    expect(document.activeElement).toBe(button("After"));
  });

  it("goes back to the remembered cell when focus returns to the rows", async () => {
    const on = handlers();
    await enter(on);
    await press(cursor(), "ArrowDown");
    await press(cursor(), "ArrowRight");
    await press(cursor(), "Escape");

    await press(
      document.querySelector("[data-database-keyboard-rows]") as HTMLElement,
      "ArrowDown",
    );
    expect(cursorCell()).toBe("b:status");
  });

  it("steps into a name cell's own buttons with F2 and back out with Escape", async () => {
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    const on = handlers();
    await enter(on);
    await press(cursor(), "ArrowDown");

    await press(cursor(), "F2");
    expect(document.activeElement).toBe(button("Page b"));

    await press(button("Page b"), "Escape");
    expect(document.activeElement).toBe(cursor());
    expect(cursorCell()).toBe("b:name");
  });

  it("keeps the cursor on an opened row so focus can come back to it", async () => {
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    const on = handlers();
    await enter(on);
    await press(cursor(), "ArrowDown");
    const opened = cursor();

    await press(opened, "Enter", { ctrlKey: true });
    expect(on.onOpen).toHaveBeenCalledWith("b");
    await focus(button("After"));
    expect(cursor()).toBe(opened);

    await focus(opened);
    expect(document.activeElement).toBe(opened);
    expect(cursorCell()).toBe("b:name");
  });

  it("opens a list cell's editor with Enter and moves down after it closes", async () => {
    const on = handlers();
    await enter(on);
    await press(cursor(), "ArrowRight");

    await press(cursor(), "Enter");
    expect(on.openList).toHaveBeenCalledWith("a");

    const popover = document.createElement("input");
    document.body.appendChild(popover);
    await focus(popover);
    await press(popover, "Enter");
    await focus(button("Todo"));

    expect(cursorCell()).toBe("b:status");
  });

  it("hands typed text to a list cell's editor", async () => {
    const on = handlers();
    await enter(on);
    await press(cursor(), "ArrowRight");

    await typeInto(cursor(), "d");

    expect(on.openList).toHaveBeenCalledWith("a");
    expect(readCellEditText("a", "status")).toBe("d");
  });

  it("toggles a checkbox cell with Space", async () => {
    const on = handlers();
    await enter(on);
    await press(cursor(), "End");

    await press(cursor(), " ");
    expect(on.toggle).toHaveBeenCalledWith("a");
  });

  it("jumps to the New page line with Shift Enter", async () => {
    const on = handlers();
    await enter(on);

    await press(cursor(), "Enter", { shiftKey: true });
    expect(document.activeElement).toBe(button("New page"));
  });

  it("lets a viewer move and open rows but not edit them", async () => {
    const on = handlers();
    renderUi(<Table rowIds={["a", "b"]} readOnly on={on} />);
    await focus(button("Page a"));

    await press(cursor(), "ArrowDown");
    expect(cursorCell()).toBe("b:name");

    const typed = new KeyboardEvent("keydown", {
      key: "x",
      bubbles: true,
      cancelable: true,
    });
    cursor().dispatchEvent(typed);
    expect(typed.defaultPrevented).toBe(true);

    await press(cursor(), "Enter");
    expect(on.onOpen).toHaveBeenLastCalledWith("b");
    await press(cursor(), "Enter", { ctrlKey: true });
    expect(on.onOpen).toHaveBeenCalledTimes(2);
    expect(on.save).not.toHaveBeenCalled();
  });

  it("keeps the cursor on its row when others add rows, and moves on when it is deleted", async () => {
    const on = handlers();
    const view = renderUi(<Table rowIds={["a", "b", "c"]} on={on} />);
    await focus(button("Page a"));
    await press(cursor(), "ArrowDown");
    await press(cursor(), "ArrowRight");
    expect(cursorCell()).toBe("b:status");

    view.rerender(<Table rowIds={["new", "a", "b", "c"]} on={on} />);
    expect(cursorCell()).toBe("b:status");

    view.rerender(<Table rowIds={["new", "a", "c"]} on={on} />);
    expect(cursorCell()).toBe("c:status");
  });
});
