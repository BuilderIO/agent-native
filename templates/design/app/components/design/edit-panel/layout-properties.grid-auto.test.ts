import { describe, expect, it, vi } from "vitest";

import type { ElementInfo } from "../types";
import {
  gridTemplateForTracks,
  gridTemplatePatchForChange,
  gridValueForElement,
  parseGridTemplate,
} from "./layout-properties";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

function gridElement(
  gridTemplateColumns: string,
  computedColumns: string,
): ElementInfo {
  return {
    tagName: "div",
    classes: [],
    isGridContainer: true,
    inlineStyles: { gridTemplateColumns },
    computedStyles: {
      display: "grid",
      gridTemplateColumns: computedColumns,
      gridTemplateRows: "40px",
      columnGap: "0px",
      rowGap: "0px",
      width: "600px",
      height: "40px",
    },
    boundingRect: { x: 0, y: 0, width: 600, height: 40 },
    isFlexChild: false,
    isFlexContainer: false,
    childElementCount: 3,
  } as ElementInfo;
}

describe("auto grid columns", () => {
  it("parses auto-fit and auto-fill minmax templates as Auto with the min width", () => {
    expect(parseGridTemplate("repeat(auto-fit, minmax(180px, 1fr))")).toEqual({
      count: 1,
      sizing: "auto",
      fixedSize: 180,
    });
    expect(
      parseGridTemplate("repeat( auto-fill ,minmax( 96.5px , 1fr ) )"),
    ).toEqual({ count: 1, sizing: "auto", fixedSize: 96.5 });
    expect(parseGridTemplate("repeat(auto-fit, minmax(12rem, 1fr))")).toEqual(
      expect.objectContaining({ sizing: "custom" }),
    );
  });

  it("serializes Auto as auto-fit and keeps an authored auto-fill keyword", () => {
    expect(gridTemplateForTracks(3, "auto", 200, undefined)).toBe(
      "repeat(auto-fit, minmax(200px, 1fr))",
    );
    expect(gridTemplateForTracks(3, "auto", undefined, undefined)).toBe(
      "repeat(auto-fit, minmax(160px, 1fr))",
    );
    expect(
      gridTemplateForTracks(
        3,
        "auto",
        240,
        "repeat(auto-fill, minmax(200px, 1fr))",
      ),
    ).toBe("repeat(auto-fill, minmax(240px, 1fr))");
  });

  it("reads the authored template and takes the column count from the resolved tracks", () => {
    const grid = gridValueForElement(
      gridElement("repeat(auto-fit, minmax(180px, 1fr))", "200px 200px 200px"),
    );
    expect(grid).toMatchObject({
      columns: 3,
      columnSizing: "auto",
      columnSize: 180,
    });
  });

  it("does not count the empty tracks auto-fit collapses to 0px", () => {
    const grid = gridValueForElement(
      gridElement(
        "repeat(auto-fit, minmax(160px, 1fr))",
        "192px 192px 192px 192px 192px 192px 0px",
      ),
    );
    expect(grid).toMatchObject({ columns: 6, columnSizing: "auto" });
  });

  it("switches between a fixed count and Auto through the column template only", () => {
    const fill = gridValueForElement(
      gridElement("repeat(2, minmax(0, 1fr))", "300px 300px"),
    );
    expect(
      gridTemplatePatchForChange(fill, { ...fill, columnSizing: "auto" }),
    ).toEqual({
      gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    });

    const auto = gridValueForElement(
      gridElement("repeat(auto-fill, minmax(180px, 1fr))", "200px 200px 200px"),
    );
    expect(
      gridTemplatePatchForChange(auto, { ...auto, columnSize: 240 }),
    ).toEqual({
      gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
    });
    expect(
      gridTemplatePatchForChange(auto, { ...auto, columnSizing: "fill" }),
    ).toEqual({ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" });
    expect(gridTemplatePatchForChange(auto, { ...auto, columns: 4 })).toEqual({
      gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    });
  });
});
