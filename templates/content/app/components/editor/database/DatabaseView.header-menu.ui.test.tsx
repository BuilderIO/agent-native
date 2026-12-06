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

import { ColumnHeaderMenuContent } from "./DatabaseView";
import type { DatabaseFilter, DatabaseSort } from "./types";

type ActEnvironment = { IS_REACT_ACT_ENVIRONMENT?: boolean };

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
  const [sorts, setSorts] = useState(initialSorts);
  const [filters, setFilters] = useState<DatabaseFilter[]>([]);
  return (
    <>
      <output>
        {[
          ...sorts.map((sort) => `${sort.key} ${sort.direction}`),
          ...filters.map((filter) => `${filter.key} ${filter.operator}`),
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
          sorts={sorts}
          filters={filters}
          onSortsChange={setSorts}
          onFiltersChange={setFilters}
        />
      </DropdownMenu>
    </>
  );
}

async function choose(item: HTMLElement, result: string) {
  const environment = globalThis as ActEnvironment;
  environment.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    item.click();
    const atClick = {
      shown: shown(),
      menuOpen: document.querySelector('[role="menu"]') !== null,
    };
    await vi.waitFor(() => expect(shown()).toBe(result));
    return atClick;
  } finally {
    environment.IS_REACT_ACT_ENVIRONMENT = true;
  }
}

describe("column header menu", () => {
  it("closes at the click and sorts the table just after", async () => {
    renderUi(<Table />);
    await click(menuItem("Sort"));

    const atClick = await choose(menuItem("High → low"), "effort desc");

    expect(atClick).toEqual({ shown: "", menuOpen: false });
  });

  it("closes at the click and filters the table just after", async () => {
    renderUi(<Table />);
    await click(menuItem("Filter"));

    const atClick = await choose(
      menuItem("Filter not empty"),
      "effort is_not_empty",
    );

    expect(atClick).toEqual({ shown: "", menuOpen: false });
  });

  it("closes at the click and clears the sort just after", async () => {
    renderUi(
      <Table
        initialSorts={[{ key: "effort", label: "Effort", direction: "asc" }]}
      />,
    );
    await click(menuItem("Sort"));

    const atClick = await choose(menuItem("Clear sort"), "");

    expect(atClick).toEqual({ shown: "effort asc", menuOpen: false });
  });
});
