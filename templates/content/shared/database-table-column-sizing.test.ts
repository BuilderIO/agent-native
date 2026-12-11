import { describe, expect, it } from "vitest";

import {
  DATABASE_COLUMN_MAX_WIDTH,
  databaseCellOptionsRoom,
  databaseColumnFitWidth,
  databaseColumnSizing,
  databaseColumnWidth,
  databaseColumnWrapsByDefault,
  databaseHeaderFitWidth,
  databaseOptionsInRoom,
} from "./database-table-column-sizing";

const measure = (text: string) => text.length * 6;
const optionChipChrome = 12 + 8 + 20 + 1;
const headerChrome = 41;
const typeIconWithGap = 16 + 8;

describe("table column floors", () => {
  it("lets a checkbox column shrink to the checkbox", () => {
    expect(
      databaseColumnSizing({ kind: "checkbox", label: "Deep focus" }, measure)
        .min,
    ).toBe(32);
  });

  it("stops an option column at its widest chip, not a fixed floor", () => {
    const priority = databaseColumnSizing(
      {
        kind: "select",
        label: "Priority",
        optionNames: ["P0", "P1", "P2", "P3", "P4"],
      },
      measure,
    );
    expect(priority.min).toBe(12 + optionChipChrome);
  });

  it("never raises an option column's floor above the ordinary 96px", () => {
    const tiny = databaseColumnSizing(
      { kind: "status", label: "State", optionNames: ["A"] },
      measure,
    );
    const long = databaseColumnSizing(
      {
        kind: "multi_select",
        label: "Project",
        optionNames: ["Agent-Native Content", "Bloom"],
      },
      measure,
    );
    expect(tiny.min).toBe(6 + optionChipChrome);
    expect(long.min).toBe(96);
  });

  it("keeps the ordinary floors for the Name column and every other type", () => {
    expect(
      databaseColumnSizing({ kind: "name", label: "Name" }, measure).min,
    ).toBe(220);
    for (const kind of ["text", "url", "number", "date", "person"] as const) {
      expect(databaseColumnSizing({ kind, label: "Field" }, measure).min).toBe(
        96,
      );
    }
    expect(
      databaseColumnSizing({ kind: "select", label: "Empty" }, measure).min,
    ).toBe(96);
  });
});

describe("table column defaults", () => {
  it("opens a checkbox or option column at its header and widest chip", () => {
    expect(
      databaseColumnSizing({ kind: "checkbox", label: "Done" }, measure)
        .defaultWidth,
    ).toBe(databaseHeaderFitWidth("Done", measure));
    expect(
      databaseColumnSizing(
        {
          kind: "select",
          label: "Whose turn",
          optionNames: ["Alice", "Agent"],
        },
        measure,
      ).defaultWidth,
    ).toBe(databaseHeaderFitWidth("Whose turn", measure));
  });

  it("caps a fitted default at 180px", () => {
    expect(
      databaseColumnSizing(
        {
          kind: "checkbox",
          label: "A very long checkbox column name indeed",
        },
        measure,
      ).defaultWidth,
    ).toBe(180);
  });

  it("keeps today's defaults for other columns", () => {
    expect(
      databaseColumnSizing({ kind: "name", label: "Name" }, measure)
        .defaultWidth,
    ).toBe(380);
    expect(
      databaseColumnSizing({ kind: "text", label: "Next" }, measure)
        .defaultWidth,
    ).toBe(180);
  });

  it("uses a saved width as it is, only within the column's floor and the cap", () => {
    const sizing = { min: 32, defaultWidth: 69 };
    expect(databaseColumnWidth(undefined, sizing)).toBe(69);
    expect(databaseColumnWidth(96, sizing)).toBe(96);
    expect(databaseColumnWidth(10, sizing)).toBe(32);
    expect(databaseColumnWidth(5_000, sizing)).toBe(DATABASE_COLUMN_MAX_WIDTH);
  });
});

describe("header fit", () => {
  const sorted = { sortDirection: "asc", activeFilterCount: 0 };
  const sortedAndFilteredTwice = {
    sortDirection: "desc",
    activeFilterCount: 2,
  };
  const sortArrowWithGap = 14 + 4;

  it("adds the type icon back once the name is long enough to show it", () => {
    expect(databaseHeaderFitWidth("Done", measure)).toBe(headerChrome + 24);
    expect(databaseHeaderFitWidth("A".repeat(20), measure)).toBe(
      headerChrome + 120 + typeIconWithGap,
    );
  });

  it("makes room for a sort arrow and a filter badge after the name", () => {
    expect(databaseHeaderFitWidth("Due", measure, sorted)).toBe(
      headerChrome + 18 + sortArrowWithGap,
    );
    expect(databaseHeaderFitWidth("Due", measure, sortedAndFilteredTwice)).toBe(
      headerChrome + 18 + 14 + 2 + (20 + 2 + 6) + 4,
    );
  });

  it("widens the gap before the indicators once the type icon shows", () => {
    expect(databaseHeaderFitWidth("A".repeat(20), measure, sorted)).toBe(
      headerChrome + 120 + 14 + 8 + typeIconWithGap,
    );
  });

  it("opens a sorted option column wide enough for its name and arrow", () => {
    const priority = {
      kind: "select" as const,
      label: "Priority",
      optionNames: ["P0", "P1"],
    };
    expect(databaseColumnSizing(priority, measure).defaultWidth).toBe(
      headerChrome + 48,
    );
    expect(
      databaseColumnSizing({ ...priority, headerIndicators: sorted }, measure)
        .defaultWidth,
    ).toBe(headerChrome + 48 + sortArrowWithGap);
  });
});

describe("fit to content", () => {
  it("widens to the widest loaded value", () => {
    expect(
      databaseColumnFitWidth({
        headerWidth: 80,
        contentWidths: [120, 230.4, 90],
        min: 96,
        wraps: false,
      }),
    ).toBe(231);
  });

  it("never goes below the header or the column's floor", () => {
    expect(
      databaseColumnFitWidth({
        headerWidth: 70,
        contentWidths: [20],
        min: 32,
        wraps: false,
      }),
    ).toBe(70);
    expect(
      databaseColumnFitWidth({
        headerWidth: 70,
        contentWidths: [],
        min: 220,
        wraps: true,
      }),
    ).toBe(220);
  });

  it("stops a wrapping column at a readable measure and a single-line one at the cap", () => {
    const long = { headerWidth: 80, contentWidths: [2_000], min: 96 };
    expect(databaseColumnFitWidth({ ...long, wraps: true })).toBe(360);
    expect(databaseColumnFitWidth({ ...long, wraps: false })).toBe(640);
  });
});

describe("wrap defaults", () => {
  it("wraps the Name and text columns and keeps everything else on one line", () => {
    expect(databaseColumnWrapsByDefault("name")).toBe(true);
    expect(databaseColumnWrapsByDefault("text")).toBe(true);
    for (const kind of [
      "url",
      "email",
      "phone",
      "select",
      "multi_select",
      "number",
      "relation",
    ] as const) {
      expect(databaseColumnWrapsByDefault(kind)).toBe(false);
    }
  });
});

describe("options in a cell", () => {
  it("gives them the column less its border and the inset on both sides", () => {
    expect(databaseCellOptionsRoom(180, 12)).toBe(155);
  });

  it("leaves room for the count before choosing what to show", () => {
    const names = ["AA", "BB"];
    const both = 24 + 4 + 24;
    expect(databaseOptionsInRoom(names, both, measure)).toEqual({
      shown: [0, 1],
      fullWidth: both,
    });
    expect(databaseOptionsInRoom(names, both - 1, measure).shown).toEqual([0]);
  });

  it("shows one option that is wider than the cell", () => {
    expect(databaseOptionsInRoom(["Wide option"], 20, measure).shown).toEqual([
      0,
    ]);
  });
});
