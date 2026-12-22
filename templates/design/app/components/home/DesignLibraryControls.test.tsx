// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_DESIGN_LIBRARY_PREFS } from "@/lib/design-library-prefs";

import { DesignLibraryControls } from "./DesignLibraryControls";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

let host: HTMLElement;
let root: Root;
const onFilterChange = vi.fn();
const onPrefsChange = vi.fn();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onFilterChange.mockReset();
  onPrefsChange.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <DesignLibraryControls
        filter="all"
        onFilterChange={onFilterChange}
        prefs={DEFAULT_DESIGN_LIBRARY_PREFS}
        onPrefsChange={onPrefsChange}
      />,
    ),
  );
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

function click(element: Element | null | undefined) {
  if (!element) throw new Error("element is not mounted");
  act(() => {
    element.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

describe("DesignLibraryControls", () => {
  it("shows the current sort on the menu trigger", () => {
    const trigger = host.querySelector('[aria-label="home.libraryFilterMenu"]');
    expect(trigger?.textContent).toBe("home.sortModified");
  });

  it("changes the sort field, order and owner through the menu radios", () => {
    click(host.querySelector('[aria-label="home.libraryFilterMenu"]'));
    const items = () =>
      Array.from(document.querySelectorAll('[role="menuitemradio"]'));
    const item = (label: string) =>
      items().find((candidate) => candidate.textContent === label);
    expect(items().map((candidate) => candidate.textContent)).toEqual([
      "home.ownedByAnyone",
      "home.ownedByMe",
      "home.sharedWithMe",
      "home.sortAlphabetical",
      "home.sortCreated",
      "home.sortModified",
      "home.orderOldest",
      "home.orderNewest",
    ]);
    click(item("home.sortAlphabetical"));
    expect(onPrefsChange).toHaveBeenLastCalledWith({
      sortBy: "alphabetical",
      order: "asc",
    });
  });

  it("switches the view from the toggle", () => {
    click(host.querySelector('[aria-label="home.viewList"]'));
    expect(onPrefsChange).toHaveBeenLastCalledWith({ view: "list" });
  });
});
