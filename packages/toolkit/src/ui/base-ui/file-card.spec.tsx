// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  FileCard,
  FileCardFooter,
  FileCardGrid,
  FileCardMedia,
  FileCardSkeleton,
  FileCardSubtitle,
  FileCardText,
  FileCardTitle,
} from "./file-card.js";

afterEach(cleanup);

const IDS = ["a", "b", "c"];

function Harness({
  onOpen = () => {},
  initial = [],
}: {
  onOpen?: (id: string) => void;
  initial?: string[];
}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(initial),
  );
  return (
    <FileCardGrid
      aria-label="Files"
      selectedIds={selected}
      onSelectedIdsChange={setSelected}
      onOpen={onOpen}
    >
      {IDS.map((id) => (
        <FileCard key={id} fileId={id}>
          <FileCardMedia />
          <FileCardFooter>
            <FileCardText>
              <FileCardTitle>{`File ${id}`}</FileCardTitle>
              <FileCardSubtitle>Edited now</FileCardSubtitle>
            </FileCardText>
          </FileCardFooter>
        </FileCard>
      ))}
    </FileCardGrid>
  );
}

const option = (id: string) =>
  screen.getByRole("option", { name: new RegExp(`File ${id}`) });

describe("FileCardGrid", () => {
  it("selects on click and replaces the previous selection", () => {
    render(<Harness />);
    fireEvent.click(option("a"));
    expect(option("a").getAttribute("aria-selected")).toBe("true");
    fireEvent.click(option("b"));
    expect(option("a").getAttribute("aria-selected")).toBe("false");
    expect(option("b").hasAttribute("data-selected")).toBe(true);
  });

  it("toggles with Cmd-click and ranges with Shift-click", () => {
    render(<Harness />);
    fireEvent.click(option("a"));
    fireEvent.click(option("c"), { metaKey: true });
    expect(option("b").getAttribute("aria-selected")).toBe("false");
    fireEvent.click(option("c"), { shiftKey: true });
    fireEvent.click(option("a"), { shiftKey: true });
    expect(IDS.map((id) => option(id).getAttribute("aria-selected"))).toEqual([
      "true",
      "true",
      "true",
    ]);
  });

  it("opens on double click and Enter, and toggles on Space", () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    fireEvent.doubleClick(option("b"));
    expect(onOpen).toHaveBeenLastCalledWith("b");
    fireEvent.keyDown(option("c"), { key: "Enter" });
    expect(onOpen).toHaveBeenLastCalledWith("c");
    fireEvent.keyDown(option("a"), { key: " " });
    expect(option("a").getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(option("a"), { key: " " });
    expect(option("a").getAttribute("aria-selected")).toBe("false");
  });

  it("clears on Escape and on a click on empty space", () => {
    render(<Harness initial={["a", "b"]} />);
    fireEvent.keyDown(option("a"), { key: "Escape" });
    expect(option("a").getAttribute("aria-selected")).toBe("false");
    fireEvent.click(option("a"));
    fireEvent.click(screen.getByRole("listbox"));
    expect(option("a").getAttribute("aria-selected")).toBe("false");
  });

  it("keeps one tab stop and moves focus with the arrow keys", () => {
    render(<Harness />);
    const stops = () =>
      IDS.filter((id) => option(id).getAttribute("tabindex") === "0");
    expect(stops()).toEqual(["a"]);
    option("a").focus();
    fireEvent.keyDown(option("a"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(option("b"));
    expect(stops()).toEqual(["b"]);
    fireEvent.keyDown(option("b"), { key: "End" });
    expect(document.activeElement).toBe(option("c"));
    fireEvent.keyDown(option("c"), { key: "Home" });
    expect(document.activeElement).toBe(option("a"));
  });

  it("selects every card with Cmd+A", () => {
    render(<Harness />);
    fireEvent.keyDown(option("a"), { key: "a", metaKey: true });
    expect(IDS.map((id) => option(id).getAttribute("aria-selected"))).toEqual([
      "true",
      "true",
      "true",
    ]);
  });

  it("selects an unselected card on context menu and keeps an existing selection", () => {
    render(<Harness initial={["a", "b"]} />);
    fireEvent.contextMenu(option("b"));
    expect(option("a").getAttribute("aria-selected")).toBe("true");
    fireEvent.contextMenu(option("c"));
    expect(option("a").getAttribute("aria-selected")).toBe("false");
    expect(option("c").getAttribute("aria-selected")).toBe("true");
  });

  it("renders a skeleton with the card's regions", () => {
    const { container } = render(
      <ul>
        <FileCardSkeleton />
      </ul>,
    );
    expect(container.querySelector(".file-card-media")).not.toBeNull();
    expect(container.querySelector(".file-card-footer")).not.toBeNull();
  });
});
