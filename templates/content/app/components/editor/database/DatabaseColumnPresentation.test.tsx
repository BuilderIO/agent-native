import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  ColumnPresentationMenuItems,
  databaseColumnWraps,
} from "./DatabaseColumnPresentation";

describe("database column presentation", () => {
  it("uses a column override ahead of the view-wide wrap default", () => {
    const presentation = {
      wrapCells: true,
      columnWrapOverrides: { title: false, notes: true },
    };

    expect(databaseColumnWraps(presentation, "title")).toBe(false);
    expect(databaseColumnWraps(presentation, "notes")).toBe(true);
    expect(databaseColumnWraps(presentation, "status")).toBe(true);
  });

  it("wraps Name and text columns unless a column override says otherwise", () => {
    const presentation = {
      wrapCells: false,
      columnWrapOverrides: { notes: false },
      wrapByDefaultColumnIds: ["name", "notes", "summary"],
    };

    expect(databaseColumnWraps(presentation, "name")).toBe(true);
    expect(databaseColumnWraps(presentation, "summary")).toBe(true);
    expect(databaseColumnWraps(presentation, "notes")).toBe(false);
    expect(databaseColumnWraps(presentation, "link")).toBe(false);
  });

  it("adds no menu chrome outside a database presentation context", () => {
    expect(
      renderToStaticMarkup(<ColumnPresentationMenuItems columnId="title" />),
    ).toBe("");
  });
});
