// @vitest-environment happy-dom

import type { DocumentProperty } from "@shared/api";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderUi } from "@/test-utils/render-ui";

import { databaseTableCellDisplayValue } from "./DatabaseView";
import { databaseColumnContentWidths } from "./table-column-widths";

const CHARACTER = 7;
const CHIP_PADDING = 12;
const GAP = 4;
const chip = (name: string) => name.length * CHARACTER + CHIP_PADDING;

function channels(...value: string[]): DocumentProperty {
  return {
    definition: {
      id: "channel",
      databaseId: "database",
      name: "Channel",
      type: "multi_select",
      visibility: "always_show",
      options: {
        options: ["Blog", "Newsletter", "Social"].map((name) => ({
          id: name.toLowerCase(),
          name,
          color: "gray",
        })),
      },
      position: 0,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    value,
    editable: true,
  };
}

function renderCell(
  property: DocumentProperty,
  { wraps = false, room }: { wraps?: boolean; room?: number } = {},
) {
  const { container } = renderUi(
    <>{databaseTableCellDisplayValue(property, undefined, wraps, room)}</>,
  );
  const cell = container.firstElementChild as HTMLElement;
  return {
    texts: Array.from(cell.children, (child) => child.textContent),
    count: cell.querySelector<HTMLElement>("[title]"),
  };
}

const all = channels("blog", "newsletter", "social");
const allWidth = chip("Blog") + GAP + chip("Newsletter") + GAP + chip("Social");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("table cells with several options", () => {
  it("shows every option when they all fit", () => {
    const { texts, count } = renderCell(all, { room: allWidth });
    expect(texts).toEqual(["Blog", "Newsletter", "Social"]);
    expect(count).toBeNull();
  });

  it("shows the options that fit whole, counts the rest and names them", () => {
    const { texts, count } = renderCell(all, { room: allWidth - 1 });
    expect(texts).toEqual(["Blog", "Newsletter", "+1"]);
    expect(count?.title).toBe("Social");
  });

  it("passes over an option too wide to sit beside the count", () => {
    const { texts, count } = renderCell(channels("newsletter", "blog"), {
      room: chip("Newsletter"),
    });
    expect(texts).toEqual(["Blog", "+1"]);
    expect(count?.title).toBe("Newsletter");
  });

  it("cuts the first option when none fits", () => {
    const { texts } = renderCell(channels("newsletter", "social"), {
      room: 40,
    });
    expect(texts).toEqual(["Newsletter", "+1"]);
  });

  it("shows every option in a column that wraps", () => {
    const { texts, count } = renderCell(all, { wraps: true, room: 40 });
    expect(texts).toEqual(["Blog", "Newsletter", "Social"]);
    expect(count).toBeNull();
  });

  it.each([
    ["some are counted", 60],
    ["all of them show", allWidth],
  ])("fits a column to every option when %s", (_, room) => {
    const { container } = renderUi(
      <div>
        <div data-database-row-id="a">
          <div data-table-column="channel">
            {databaseTableCellDisplayValue(all, undefined, false, room)}
          </div>
        </div>
      </div>,
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        const value = this.querySelector<HTMLElement>("[data-fit-width]");
        return { width: parseFloat(value?.style.width ?? "0") } as DOMRect;
      },
    );

    expect(databaseColumnContentWidths(container, "channel")).toEqual([
      allWidth + 1,
    ]);
  });
});
