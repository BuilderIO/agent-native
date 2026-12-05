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

import {
  SidebarSearch,
  type SidebarSearchProps,
  type SidebarSearchResult,
} from "./sidebar-search.js";

afterEach(cleanup);

const RESULTS: SidebarSearchResult[] = [
  { id: "a", title: "Alpha", subtitle: "Edited 1h ago" },
  { id: "b", title: "Beta", subtitle: "Edited 2h ago" },
];

function Harness(props: Partial<SidebarSearchProps>) {
  const [query, setQuery] = React.useState("");
  return (
    <SidebarSearch
      aria-label="Search"
      shortcut="⌘F"
      heading="Recents"
      results={RESULTS}
      empty="No designs match"
      query={query}
      onQueryChange={setQuery}
      onSelect={() => {}}
      {...props}
    />
  );
}

function field() {
  return screen.getByRole<HTMLInputElement>("combobox", { name: "Search" });
}

describe("SidebarSearch", () => {
  it("opens on focus with the heading and rows", async () => {
    render(<Harness />);
    await act(async () => {
      fireEvent.focus(field());
    });
    expect(await screen.findByText("Recents")).toBeDefined();
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "AlphaEdited 1h ago",
      "BetaEdited 2h ago",
    ]);
    expect(screen.getByText("⌘F")).toBeDefined();
  });

  it("reports typing, and moves the active row with the arrow keys and selects it with Enter", async () => {
    const onQueryChange = vi.fn();
    const onSelect = vi.fn();
    render(<Harness onQueryChange={onQueryChange} onSelect={onSelect} />);
    await act(async () => {
      fireEvent.focus(field());
    });
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(field(), "a");
      field().dispatchEvent(
        new InputEvent("input", { bubbles: true, inputType: "insertText" }),
      );
    });
    expect(onQueryChange).toHaveBeenCalledWith("a");
    await act(async () => {
      fireEvent.keyDown(field(), { key: "ArrowDown" });
    });
    await act(async () => {
      fireEvent.keyDown(field(), { key: "Enter" });
    });
    expect(onSelect).toHaveBeenCalledWith(RESULTS[1]);
  });

  it("selects a pressed row", async () => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    await act(async () => {
      fireEvent.focus(field());
    });
    await act(async () => {
      fireEvent.click(await screen.findByRole("option", { name: /Beta/ }));
    });
    expect(onSelect).toHaveBeenCalledWith(RESULTS[1]);
  });

  it("shows the empty message, and loading rows instead while loading", async () => {
    const { rerender } = render(<Harness results={[]} />);
    await act(async () => {
      fireEvent.focus(field());
    });
    expect(await screen.findByText("No designs match")).toBeDefined();
    rerender(<Harness results={[]} loading loadingRows={3} />);
    expect(screen.queryByText("No designs match")).toBeNull();
    expect(
      document.querySelectorAll(".autocomplete-item-skeleton"),
    ).toHaveLength(3);
  });

  it("closes on Escape", async () => {
    render(<Harness />);
    await act(async () => {
      fireEvent.focus(field());
    });
    await screen.findByRole("listbox");
    await act(async () => {
      fireEvent.keyDown(field(), { key: "Escape" });
    });
    expect(field().getAttribute("aria-expanded")).toBe("false");
  });
});
