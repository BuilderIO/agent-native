// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FileTable, FileTableRow } from "./file-table.js";
import { TableBody, TableCell, TableFile, TableMedia } from "./table.js";

afterEach(cleanup);

const IDS = ["a", "b", "c"];

function Harness({ onOpen = () => {} }: { onOpen?: (id: string) => void }) {
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(
    new Set(),
  );
  return (
    <FileTable
      aria-label="Files"
      selectedIds={selected}
      onSelectedIdsChange={setSelected}
      onOpen={onOpen}
    >
      <TableBody>
        {IDS.map((id) => (
          <FileTableRow key={id} fileId={id}>
            <TableCell>
              <TableFile>
                <TableMedia />
                {id}
              </TableFile>
            </TableCell>
          </FileTableRow>
        ))}
      </TableBody>
    </FileTable>
  );
}

function rows() {
  return Array.from(document.querySelectorAll<HTMLElement>("tr"));
}

describe("FileTable", () => {
  it("selects on click, toggles with Cmd and ranges with Shift", () => {
    render(<Harness />);
    fireEvent.click(rows()[0]);
    expect(rows().map((r) => r.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    fireEvent.click(rows()[2], { shiftKey: true });
    expect(rows().map((r) => r.getAttribute("aria-selected"))).toEqual([
      "true",
      "true",
      "true",
    ]);
    fireEvent.click(rows()[1], { metaKey: true });
    expect(rows()[1].getAttribute("aria-selected")).toBe("false");
  });

  it("has one tab stop, moves with the arrow keys and opens with Enter or a double click", () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    expect(rows().map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    rows()[0].focus();
    fireEvent.keyDown(rows()[0], { key: "ArrowDown" });
    expect(document.activeElement).toBe(rows()[1]);
    fireEvent.keyDown(rows()[1], { key: "Enter" });
    expect(onOpen).toHaveBeenCalledWith("b");
    fireEvent.doubleClick(rows()[2]);
    expect(onOpen).toHaveBeenCalledWith("c");
  });

  it("clears the selection with Escape and selects all with Cmd+A", () => {
    render(<Harness />);
    rows()[0].focus();
    act(() => {
      fireEvent.keyDown(rows()[0], { key: "a", metaKey: true });
    });
    expect(
      rows().every((r) => r.getAttribute("aria-selected") === "true"),
    ).toBe(true);
    fireEvent.keyDown(rows()[0], { key: "Escape" });
    expect(rows().some((r) => r.getAttribute("aria-selected") === "true")).toBe(
      false,
    );
  });

  it("refuses a row outside a table", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<FileTableRow fileId="x" />)).toThrow(/FileTable/);
    error.mockRestore();
    expect(screen.queryByRole("row")).toBeNull();
  });
});
