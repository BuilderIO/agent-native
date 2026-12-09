// @vitest-environment happy-dom

import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { click, renderUi } from "@/test-utils/render-ui";

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useSession: () => ({ session: null }),
}));

import { useViewChangeAfterPaint } from "./after-next-paint";
import { ColumnHeaderMenuContent } from "./DatabaseView";
import type { DatabaseFilter, DatabaseSort } from "./types";

type ActEnvironment = { IS_REACT_ACT_ENVIRONMENT?: boolean };
type View = { id: string; sorts: DatabaseSort[]; filters: DatabaseFilter[] };

function menuItem(text: string) {
  const match = [
    ...document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
  ].find((candidate) => candidate.textContent.trim() === text);
  if (!match) throw new Error(`No menu item "${text}"`);
  return match;
}

function shown() {
  return document.querySelector("output")?.textContent ?? null;
}

function Table({ initialSorts = [] }: { initialSorts?: DatabaseSort[] }) {
  const [view, setView] = useState<View>({
    id: "view",
    sorts: initialSorts,
    filters: [],
  });
  const changeView = useViewChangeAfterPaint<View>(view.id, setView);
  return (
    <>
      <output>
        {[
          ...view.sorts.map((sort) => `${sort.key} ${sort.direction}`),
          ...view.filters.map((filter) => `${filter.key} ${filter.operator}`),
        ].join(", ")}
      </output>
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger asChild>
          <button type="button">Effort</button>
        </DropdownMenuTrigger>
        <ColumnHeaderMenuContent
          columnKey="effort"
          label="Effort"
          propertyType="number"
          sorts={view.sorts}
          filters={view.filters}
          onSortsChange={(change) =>
            changeView((current) => ({
              ...current,
              sorts: change(current.sorts),
            }))
          }
          onFiltersChange={(change) =>
            changeView((current) => ({
              ...current,
              filters: change(current.filters),
            }))
          }
        />
      </DropdownMenu>
    </>
  );
}

async function choose(item: HTMLElement, result: string) {
  const environment = globalThis as ActEnvironment;
  environment.IS_REACT_ACT_ENVIRONMENT = false;
  const before = shown();
  const order: string[] = [];
  const observer = new MutationObserver(() => {
    const menuClosed =
      !order.some((step) => step.startsWith("menu")) &&
      !document.querySelector('[role="menu"]');
    const tableChanged =
      !order.some((step) => step.includes("table")) && shown() !== before;
    if (menuClosed && tableChanged) order.push("menu closed and table changed");
    else if (menuClosed) order.push("menu closed");
    else if (tableChanged) order.push("table changed");
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  try {
    item.click();
    expect(shown()).toBe(before);
    await vi.waitFor(() => expect(shown()).toBe(result));
    await vi.waitFor(() => expect(order).toHaveLength(2));
    return order;
  } finally {
    observer.disconnect();
    environment.IS_REACT_ACT_ENVIRONMENT = true;
  }
}

describe("column header menu", () => {
  it("closes before it sorts the table", async () => {
    renderUi(<Table />);
    await click(menuItem("Sort"));

    const order = await choose(menuItem("High → low"), "effort desc");

    expect(order).toEqual(["menu closed", "table changed"]);
  });

  it("closes before it filters the table", async () => {
    renderUi(<Table />);
    await click(menuItem("Filter"));

    const order = await choose(
      menuItem("Filter not empty"),
      "effort is_not_empty",
    );

    expect(order).toEqual(["menu closed", "table changed"]);
  });

  it("closes before it clears the sort", async () => {
    renderUi(
      <Table
        initialSorts={[{ key: "effort", label: "Effort", direction: "asc" }]}
      />,
    );
    await click(menuItem("Sort"));

    const order = await choose(menuItem("Clear sort"), "");

    expect(order).toEqual(["menu closed", "table changed"]);
  });
});
