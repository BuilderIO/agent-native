// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";

import {
  dataGridKeyIntent,
  dataGridPrefixFirst,
  dataGridStep,
  dataGridTabbableBeyond,
  type DataGridKeyInput,
} from "./index.js";

function key(name: string, modifiers: Partial<DataGridKeyInput> = {}) {
  return dataGridKeyIntent({
    key: name,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...modifiers,
  });
}

describe("dataGridKeyIntent", () => {
  it("reads the keys the table answers to", () => {
    expect(key("ArrowDown")).toEqual({ kind: "move", direction: "down" });
    expect(key("Home")).toEqual({ kind: "edge", edge: "row-start" });
    expect(key("End")).toEqual({ kind: "edge", edge: "row-end" });
    expect(key("Tab")).toEqual({ kind: "tab", direction: "next" });
    expect(key("Tab", { shiftKey: true })).toEqual({
      kind: "tab",
      direction: "previous",
    });
    expect(key("Enter")).toEqual({ kind: "edit" });
    expect(key(" ")).toEqual({ kind: "edit" });
    expect(key("Enter", { shiftKey: true })).toEqual({ kind: "new-row" });
    expect(key("Enter", { ctrlKey: true })).toEqual({ kind: "open" });
    expect(key("Enter", { metaKey: true })).toEqual({ kind: "open" });
    expect(key("F2")).toEqual({ kind: "inner" });
    expect(key("Escape")).toEqual({ kind: "step-out" });
  });

  it("lets typed text through, accents and composition included", () => {
    expect(key("d")).toEqual({ kind: "type" });
    expect(key("D", { shiftKey: true })).toEqual({ kind: "type" });
    expect(key("é")).toEqual({ kind: "type" });
    expect(key("Dead")).toEqual({ kind: "type" });
    expect(key("Process")).toEqual({ kind: "type" });
    expect(key("ArrowLeft", { isComposing: true })).toEqual({ kind: "type" });
    expect(key("😀")).toEqual({ kind: "type" });
  });

  it("leaves shortcuts and other keys to the browser", () => {
    expect(key("c", { ctrlKey: true })).toBeNull();
    expect(key("v", { metaKey: true })).toBeNull();
    expect(key("ArrowDown", { altKey: true })).toBeNull();
    expect(key("Enter", { altKey: true })).toBeNull();
    expect(key("Shift")).toBeNull();
    expect(key("PageDown")).toBeNull();
  });
});

describe("dataGridStep", () => {
  const shape = { rows: 3, columns: () => 4 };

  it("moves one cell and stops at the edges", () => {
    const move = (direction: "up" | "down" | "left" | "right") =>
      ({ kind: "move", direction }) as const;
    expect(dataGridStep({ row: 1, column: 1 }, move("down"), shape)).toEqual({
      row: 2,
      column: 1,
    });
    expect(dataGridStep({ row: 0, column: 0 }, move("up"), shape)).toEqual({
      row: 0,
      column: 0,
    });
    expect(dataGridStep({ row: 2, column: 3 }, move("down"), shape)).toEqual({
      row: 2,
      column: 3,
    });
    expect(dataGridStep({ row: 1, column: 0 }, move("left"), shape)).toEqual({
      row: 1,
      column: 0,
    });
    expect(dataGridStep({ row: 1, column: 3 }, move("right"), shape)).toEqual({
      row: 1,
      column: 3,
    });
  });

  it("goes to the first and last cell of the row", () => {
    expect(
      dataGridStep(
        { row: 1, column: 2 },
        { kind: "edge", edge: "row-start" },
        shape,
      ),
    ).toEqual({ row: 1, column: 0 });
    expect(
      dataGridStep(
        { row: 1, column: 0 },
        { kind: "edge", edge: "row-end" },
        shape,
      ),
    ).toEqual({ row: 1, column: 3 });
  });

  it("wraps Tab between rows and steps past both ends", () => {
    const next = { kind: "tab", direction: "next" } as const;
    const previous = { kind: "tab", direction: "previous" } as const;
    expect(dataGridStep({ row: 0, column: 3 }, next, shape)).toEqual({
      row: 1,
      column: 0,
    });
    expect(dataGridStep({ row: 1, column: 0 }, previous, shape)).toEqual({
      row: 0,
      column: 3,
    });
    expect(dataGridStep({ row: 2, column: 3 }, next, shape)).toBe("after");
    expect(dataGridStep({ row: 0, column: 0 }, previous, shape)).toBe("before");
  });

  it("keeps a stale position inside the table", () => {
    expect(
      dataGridStep(
        { row: 9, column: 9 },
        { kind: "move", direction: "up" },
        shape,
      ),
    ).toEqual({ row: 1, column: 3 });
  });
});

describe("dataGridPrefixFirst", () => {
  it("puts choices that start with the typed text first", () => {
    const options = ["Not started", "In progress", "Blocked", "Done"];
    expect(dataGridPrefixFirst(options, "d", (option) => option)).toEqual([
      "Done",
      "Not started",
      "In progress",
      "Blocked",
    ]);
    expect(dataGridPrefixFirst(options, "  ", (option) => option)).toEqual(
      options,
    );
  });
});

describe("dataGridTabbableBeyond", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("finds the next and previous stops outside the table", () => {
    document.body.innerHTML = `
      <button id="before">Before</button>
      <div id="table"><button id="inside">Inside</button></div>
      <button id="hidden" tabindex="-1">Skipped</button>
      <button id="after">After</button>`;
    for (const element of Array.from(document.querySelectorAll("button"))) {
      element.getClientRects = () =>
        [{ width: 10, height: 10 }] as unknown as DOMRectList;
    }
    const table = document.getElementById("table");
    if (!table) throw new Error("missing table");
    expect(dataGridTabbableBeyond(table, "forward")?.id).toBe("after");
    expect(dataGridTabbableBeyond(table, "backward")?.id).toBe("before");
    expect(
      dataGridTabbableBeyond(
        table,
        "forward",
        (element) => element.id === "after",
      ),
    ).toBeNull();
  });
});
