import { describe, expect, it } from "vitest";

import {
  autoLayoutAlignmentFromStyles,
  autoLayoutAlignmentStyles,
  autoLayoutDirectionStyles,
} from "./element-classification";

type Alignment = ReturnType<typeof autoLayoutAlignmentFromStyles>;

const CELLS: Alignment[] = [];
for (const horizontal of ["left", "center", "right"] as const) {
  for (const vertical of ["top", "middle", "bottom"] as const) {
    CELLS.push({ horizontal, vertical });
  }
}

const DIRECTIONS = [
  { direction: "horizontal", reversed: false, css: "row" },
  { direction: "horizontal", reversed: true, css: "row-reverse" },
  { direction: "vertical", reversed: false, css: "column" },
  { direction: "vertical", reversed: true, css: "column-reverse" },
] as const;

describe("alignment matrix to CSS", () => {
  it.each(DIRECTIONS)(
    "round-trips all nine cells in $css",
    ({ direction, reversed, css }) => {
      for (const cell of CELLS) {
        const written = autoLayoutAlignmentStyles(cell, {
          display: "flex",
          direction,
          reversed,
        });
        expect(
          autoLayoutAlignmentFromStyles(
            { flexDirection: css, ...written },
            direction,
            reversed,
          ),
        ).toEqual(cell);
      }
    },
  );

  it("puts the left edge at flex-end when a row is reversed", () => {
    expect(
      autoLayoutAlignmentStyles(
        { horizontal: "left", vertical: "top" },
        { display: "flex", direction: "horizontal", reversed: true },
      ),
    ).toEqual({ justifyContent: "flex-end", alignItems: "flex-start" });
  });

  it("maps a row's horizontal cell to justify-content and a column's to align-items", () => {
    const cell: Alignment = { horizontal: "right", vertical: "middle" };
    expect(
      autoLayoutAlignmentStyles(cell, {
        display: "flex",
        direction: "horizontal",
      }),
    ).toEqual({ justifyContent: "flex-end", alignItems: "center" });
    expect(
      autoLayoutAlignmentStyles(cell, {
        display: "flex",
        direction: "vertical",
      }),
    ).toEqual({ alignItems: "flex-end", justifyContent: "center" });
  });

  it("writes grid cell alignment as justify-items and align-items", () => {
    expect(
      autoLayoutAlignmentStyles(
        { horizontal: "center", vertical: "bottom" },
        { display: "grid", direction: "horizontal" },
      ),
    ).toEqual({ justifyItems: "center", alignItems: "flex-end" });
  });
});

describe("switching direction", () => {
  it.each(DIRECTIONS)(
    "keeps every cell where it was when leaving $css",
    ({ direction, reversed, css }) => {
      const next = direction === "horizontal" ? "vertical" : "horizontal";
      for (const cell of CELLS) {
        const styles = {
          flexDirection: css,
          ...autoLayoutAlignmentStyles(cell, {
            display: "flex",
            direction,
            reversed,
          }),
        };
        const patch = autoLayoutDirectionStyles(styles, next);
        expect(patch.flexDirection).toBe(
          `${next === "vertical" ? "column" : "row"}${reversed ? "-reverse" : ""}`,
        );
        expect(
          autoLayoutAlignmentFromStyles(
            { ...styles, ...patch },
            next,
            reversed,
          ),
        ).toEqual(cell);
      }
    },
  );

  it("toggling twice restores the original styles", () => {
    const styles = {
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
    };
    const once = {
      ...styles,
      ...autoLayoutDirectionStyles(styles, "vertical"),
    };
    const twice = { ...once, ...autoLayoutDirectionStyles(once, "horizontal") };
    expect(twice).toEqual(styles);
  });

  it("keeps auto gap on the main axis and moves only the cross alignment", () => {
    const patch = autoLayoutDirectionStyles(
      {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-end",
      },
      "vertical",
    );
    expect(patch).toEqual({
      flexDirection: "column",
      alignItems: "flex-start",
    });
  });

  it("does not rewrite alignment it cannot show in the matrix", () => {
    expect(
      autoLayoutDirectionStyles(
        {
          flexDirection: "row",
          justifyContent: "space-around",
          alignItems: "center",
        },
        "vertical",
      ),
    ).toEqual({ flexDirection: "column" });
    expect(
      autoLayoutDirectionStyles(
        {
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "stretch",
        },
        "vertical",
      ),
    ).toEqual({ flexDirection: "column" });
  });

  it("leaves mixed selections to the direction alone", () => {
    expect(
      autoLayoutDirectionStyles(
        {
          flexDirection: "Mixed",
          justifyContent: "center",
          alignItems: "center",
        },
        "vertical",
      ),
    ).toEqual({ flexDirection: "column" });
  });

  it("writes nothing but the direction when it does not change", () => {
    expect(
      autoLayoutDirectionStyles(
        {
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "center",
        },
        "horizontal",
      ),
    ).toEqual({ flexDirection: "row" });
  });
});

describe("min and max size reads", () => {
  it("reads px, rejects relative lengths, and keeps a zero max", async () => {
    const { parseConstraintLength } = await import("./element-classification");
    expect(parseConstraintLength("240px", "max")).toBe(240);
    expect(parseConstraintLength("12.5px", "min")).toBe(12.5);
    expect(parseConstraintLength("50%", "max")).toBeNull();
    expect(parseConstraintLength("20rem", "min")).toBeNull();
    expect(parseConstraintLength("100vw", "max")).toBeNull();
    expect(parseConstraintLength("none", "max")).toBeNull();
    expect(parseConstraintLength("auto", "min")).toBeNull();
    expect(parseConstraintLength("0px", "min")).toBeNull();
    expect(parseConstraintLength("0px", "max")).toBe(0);
  });
});

describe("grid track templates", () => {
  it("round-trips every uniform track count and sizing through CSS", async () => {
    const { gridTemplateForTracks, parseGridTemplate } =
      await import("./layout-properties");
    for (let count = 1; count <= 24; count += 1) {
      for (const sizing of ["fill", "hug", "fixed"] as const) {
        const template = gridTemplateForTracks(count, sizing, 120, undefined);
        const parsed = parseGridTemplate(template);
        expect(parsed.count).toBe(count);
        expect(parsed.sizing).toBe(sizing);
        expect(parsed.fixedSize).toBe(sizing === "fixed" ? 120 : undefined);
      }
    }
  });

  it("reads auto-fit and auto-fill as auto columns and keeps the keyword on write", async () => {
    const { gridTemplateForTracks, parseGridTemplate } =
      await import("./layout-properties");
    const authored = "repeat(auto-fill, minmax(200px, 1fr))";
    expect(parseGridTemplate(authored)).toMatchObject({
      sizing: "auto",
      fixedSize: 200,
    });
    expect(gridTemplateForTracks(1, "auto", 240, authored)).toBe(
      "repeat(auto-fill, minmax(240px, 1fr))",
    );
  });

  it("marks mixed or named-line templates custom instead of guessing a count and size", async () => {
    const { parseGridTemplate } = await import("./layout-properties");
    for (const template of [
      "1fr 2fr",
      "100px 1fr",
      "repeat(3, 1fr 2fr)",
      "[a] 1fr [b] 1fr",
      "minmax(100px, 1fr) 1fr",
    ]) {
      expect(parseGridTemplate(template).sizing).toBe("custom");
    }
  });

  it("never writes a count below one or a negative fixed size", async () => {
    const { gridTemplateForTracks } = await import("./layout-properties");
    expect(gridTemplateForTracks(0, "fill", undefined, undefined)).toBe(
      "repeat(1, minmax(0, 1fr))",
    );
    expect(
      gridTemplateForTracks(Number.NaN, "fill", undefined, undefined),
    ).toBe("repeat(1, minmax(0, 1fr))");
    expect(gridTemplateForTracks(2, "fixed", -50, undefined)).toBe(
      "repeat(2, 0px)",
    );
  });
});
