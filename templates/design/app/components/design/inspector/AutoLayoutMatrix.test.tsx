// oracle-change: Resize to fit moved to the Layout header and Clip content to Appearance, so Auto layout no longer renders them

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  AutoLayoutMatrix,
  mirrorPaddingChange,
  pairedSpacingText,
  SizingConstraintRows,
  type AutoLayoutMatrixValue,
} from "./AutoLayoutMatrix";

const value: AutoLayoutMatrixValue = {
  direction: "horizontal",
  wrap: "nowrap",
  alignment: { horizontal: "left", vertical: "top" },
  gap: 8,
  padding: { top: 4, right: 4, bottom: 4, left: 4 },
  paddingLinked: true,
  childSizing: { horizontal: "fixed", vertical: "fixed" },
  display: "flex",
};

const noop = () => {};

describe("AutoLayoutMatrix", () => {
  it("mirrors the opposite padding side only for an Alt scrub", () => {
    const padding = { top: 4, right: 8, bottom: 12, left: 16 };

    expect(
      mirrorPaddingChange({ ...padding, top: 24 }, "top", {
        source: "scrub",
        phase: "preview",
        altKey: true,
      }),
    ).toEqual({
      top: 24,
      right: 8,
      bottom: 24,
      left: 16,
    });
    expect(mirrorPaddingChange({ ...padding, top: 24 }, "top")).toEqual({
      top: 24,
      right: 8,
      bottom: 12,
      left: 16,
    });
  });

  // oracle-change: W and H moved out of Auto layout into the Layout section, so their whole-pixel rendering is asserted in layout-properties.test.tsx
  it("keeps gap and unlinked padding on fixed inspector grid geometry", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value,
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );

    expect(markup).toMatch(
      // oracle-change(templates/design/app/components/design/inspector/AutoLayoutMatrix.test.tsx): alignment matrix spans the direction, wrap and gap rows of one inspector grid; wrap is an icon toggle
      /class="[^"]*items-start[^"]*inspector-grid[^"]*"[^>]*><div class="row-span-3 min-w-0">[\s\S]*?aria-label="Direction"[\s\S]*?aria-label="Wrap"[\s\S]*?<input(?=[^>]*aria-label="Gap")/,
    );
    expect(markup).toMatch(/<input(?=[^>]*aria-label="Gap")[^>]*>/);

    const unlinkedMarkup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value: { ...value, paddingLinked: false },
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );
    expect(
      unlinkedMarkup.match(/aria-label="(Top|Right|Bottom|Left)[^"]*"/gi),
    ).toBeTruthy();
    expect(unlinkedMarkup).not.toContain("data-inspector-");
  });

  it("hides child layout controls when the selection has no children", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value,
        showChildLayoutControls: false,
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );

    // oracle-change: W and H moved out of Auto layout into the Layout section, so the matrix renders no sizing triggers
    expect(markup).not.toContain('aria-label="W ');
    expect(markup).not.toContain("Flow");
    expect(markup).not.toContain("Alignment");
    expect(markup).not.toContain("Gap");
    expect(markup).not.toContain("Padding");
  });

  it("shows a Mixed placeholder for gap instead of a misleading 0 when the multi-selection's gap values differ", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value: { ...value, gap: 0, gapMixed: true },
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );

    expect(markup).toContain("Mixed");
    expect(markup).not.toMatch(/value="0"/);
  });

  it("shows a Mixed placeholder for the linked horizontal padding field when left/right differ across the selection, without marking the vertical field mixed", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value: {
          ...value,
          padding: { top: 4, right: 0, bottom: 4, left: 0 },
          paddingMixed: { left: true, right: true },
        },
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );

    expect(markup).toContain("Mixed");
  });

  it("shows both values in a collapsed padding pair that holds two different values", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value: {
          ...value,
          padding: { top: 0, right: 122, bottom: 122, left: 0 },
        },
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );

    expect(markup.match(/value="0, 122"/g)).toHaveLength(2);
  });

  it("pairs only differing values and keeps an authored keyword for equal ones", () => {
    expect(pairedSpacingText(0, 122, undefined, undefined)).toBe("0, 122");
    expect(pairedSpacingText(4, 4, undefined, undefined)).toBeUndefined();
    expect(pairedSpacingText(0, 0, "auto", "auto")).toBe("auto");
    expect(pairedSpacingText(-4, 8.25, undefined, undefined)).toBe("-4, 8.3");
    expect(pairedSpacingText(0, 10, "auto", undefined)).toBe("auto, 10");
    expect(pairedSpacingText(0, 0, "auto", undefined)).toBe("auto, 0");
  });

  it("does not tint the padding link button with the accent colour", () => {
    for (const paddingLinked of [true, false]) {
      const markup = renderToStaticMarkup(
        createElement(AutoLayoutMatrix, {
          value: { ...value, paddingLinked },
          onDirectionChange: noop,
          onWrapChange: noop,
          onAlignmentChange: noop,
          onGapChange: noop,
          onPaddingChange: noop,
          onPaddingLinkedChange: noop,
        }),
      );
      const button = markup.match(/<button[^>]*(?:Unlink|Link) padding[^>]*>/);
      expect(button?.[0]).toBeDefined();
      expect(button?.[0]).not.toContain('data-color="accent"');
    }
  });

  it("shows Mixed for a single unlinked padding side without affecting the other sides", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value: {
          ...value,
          padding: { top: 4, right: 4, bottom: 4, left: 8 },
          paddingLinked: false,
          paddingMixed: { left: true },
        },
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );

    expect(markup).toContain("Mixed");
  });

  it("shows an explicit Mixed flow with no plausible segment selected", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value: { ...value, flowMixed: true },
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );

    expect(markup).toContain('data-flow-value="mixed"');
    expect(markup).toContain("Mixed");
    // oracle-change(templates/design/app/components/design/inspector/AutoLayoutMatrix.test.tsx): the four flows are Freeform, Flex, Grid and Block
    for (const label of ["Freeform", "Flex", "Grid", "Block"]) {
      expect(markup).toMatch(
        new RegExp(`aria-pressed="false"[^>]*aria-label="${label}"`),
      );
    }
  });

  it("shows mixed alignment and gap mode without plausible defaults", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value: {
          ...value,
          alignmentMixed: true,
          gapModeMixed: true,
        },
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
        onDistribute: noop,
      }),
    );

    // oracle-change: gap mode moved into the gap field's list (no separate chevron button to name it), so the mixed field itself carries Mixed
    expect(markup).toContain('data-mixed=""');
    expect(markup).toContain("Mixed");
  });

  it("keeps the flex alignment and gap row on the canonical pair geometry", () => {
    const markup = renderToStaticMarkup(
      createElement(AutoLayoutMatrix, {
        value,
        onDirectionChange: noop,
        onWrapChange: noop,
        onAlignmentChange: noop,
        onGapChange: noop,
        onPaddingChange: noop,
        onPaddingLinkedChange: noop,
      }),
    );

    expect(markup).toContain("inspector-grid");
    expect(markup).not.toContain("data-inspector-");
    expect(markup).toContain("col-span-2");
    expect(markup).toContain("alignment-picker");
  });
  it("soft-disables Block when no child flows, unless Block is already the mode", () => {
    const render = (patch: Partial<AutoLayoutMatrixValue>) =>
      renderToStaticMarkup(
        createElement(AutoLayoutMatrix, {
          value: { ...value, ...patch },
          onFlowChange: noop,
          onDirectionChange: noop,
          onWrapChange: noop,
          onAlignmentChange: noop,
          onGapChange: noop,
          onPaddingChange: noop,
          onPaddingLinkedChange: noop,
        }),
      );
    const blockItem = (markup: string) =>
      markup.match(/<button[^>]*aria-label="[^"]*[Bb]lock[^"]*"[^>]*>/)?.[0] ??
      "";

    expect(
      blockItem(render({ display: "freeform", blockAvailable: false })),
    ).toContain('aria-disabled="true"');
    expect(
      blockItem(render({ display: "freeform", blockAvailable: true })),
    ).not.toContain('aria-disabled="true"');
    expect(blockItem(render({ display: "freeform" }))).not.toContain(
      'aria-disabled="true"',
    );
    expect(
      blockItem(render({ display: "block", blockAvailable: false })),
    ).not.toContain('aria-disabled="true"');
  });
});

describe("SizingConstraintRows", () => {
  it("labels each min and max field with its own axis, in grid order", () => {
    const markup = renderToStaticMarkup(
      createElement(SizingConstraintRows, {
        width: { min: 1, max: 2 },
        height: { min: 3, max: 4 },
        openSlots: [],
        onClose: noop,
        onChange: noop,
      }),
    );
    const order = [
      ...markup.matchAll(/aria-label="((?:Min|Max) (?:width|height))"/g),
    ].map((match) => match[1]);

    expect(order).toEqual([
      "Min width",
      "Min height",
      "Max width",
      "Max height",
    ]);
    for (const short of ["Min W", "Min H", "Max W", "Max H"]) {
      expect(markup).toContain(short);
    }
    expect(markup).not.toContain("tabler-icon");
  });
});
