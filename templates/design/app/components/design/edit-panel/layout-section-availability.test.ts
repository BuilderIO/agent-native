import { describe, expect, it } from "vitest";

import type { ElementInfo } from "../types";
import {
  layoutAvailability,
  layoutSelectionFacts,
  type LayoutSelectionCapabilities,
} from "./layout-section-availability";

type ElementOverrides = {
  [K in keyof ElementInfo]?: ElementInfo[K] | undefined;
};

function element(overrides: ElementOverrides = {}): ElementInfo {
  return {
    tagName: "div",
    classes: [],
    computedStyles: { display: "block", width: "120px", height: "40px" },
    boundingRect: { x: 0, y: 0, width: 120, height: 40 },
    parentBoundingRect: { x: 0, y: 0, width: 400, height: 300 },
    isFlexChild: false,
    isFlexContainer: false,
    ...overrides,
  } as ElementInfo;
}

const frame = (overrides: ElementOverrides = {}) =>
  element({ primitiveKind: "frame", ...overrides });

const text = (overrides: ElementOverrides = {}) =>
  element({
    primitiveKind: "text",
    tagName: "span",
    textContent: "Label",
    ...overrides,
  });

const inFlexParent = (overrides: ElementOverrides = {}) => ({
  isFlexChild: true,
  parentDisplay: "flex",
  parentLayout: { display: "flex", flexDirection: "row" },
  ...overrides,
});

const absoluteStyles = {
  computedStyles: { display: "block", position: "absolute" },
};

const allCapabilities: LayoutSelectionCapabilities = {
  canAddAutoLayout: true,
  autoLayoutOpen: false,
  canDistribute: true,
  tidyUpApplies: true,
};

function availability(
  info: ElementInfo,
  selectionCount = 1,
  capabilities: Partial<LayoutSelectionCapabilities> = {},
) {
  return layoutAvailability(layoutSelectionFacts(info, selectionCount), {
    ...allCapabilities,
    ...capabilities,
  });
}

describe("layoutAvailability", () => {
  it("offers a lone freeform frame constraints and Add auto layout, and no multi-selection actions", () => {
    // oracle-change: constraints belong to absolutely positioned layers only, so the freeform frame is absolute
    const result = availability(frame(absoluteStyles));
    expect(result.header.tidyUp).toBe(false);
    expect(result.header.distribute).toBe("hidden");
    expect(result.rows.constraints).toBe(true);
    expect(result.rows.addAutoLayout).toBe(true);
    // oracle-change(templates/design/app/components/design/edit-panel/layout-section-availability.test.ts): a frame without auto layout has no Auto layout section to size it in, so Layout must offer W and H.
    expect(result.rows.size).toBe(true);
  });

  it("offers Resize to fit only while it would change something", () => {
    const fixedRow = frame({
      computedStyles: { display: "flex", width: "320px", height: "60px" },
      authoredSizeStyles: { width: "320px", height: "60px" },
      isFlexContainer: true,
      childElementCount: 1,
      childLayouts: {
        complete: true,
        looseText: false,
        children: [
          {
            nodeId: "child",
            tagName: "div",
            position: "static",
            display: "block",
            flexGrow: "0",
            alignSelf: "auto",
            justifySelf: "auto",
            float: "none",
            width: "100px",
            height: "20px",
            rect: { x: 0, y: 0, width: 100, height: 20 },
          },
        ],
      },
    });
    expect(availability(fixedRow).header.resizeToFit).toBe(true);
    expect(availability(frame()).header.resizeToFit).toBe(false);
    expect(
      availability(
        frame({
          computedStyles: {
            display: "flex",
            width: "fit-content",
            height: "fit-content",
          },
          authoredSizeStyles: { width: "fit-content", height: "fit-content" },
          isFlexContainer: true,
        }),
      ).header.resizeToFit,
    ).toBe(false);
  });

  describe("Add auto layout and the Auto layout section share one slot", () => {
    const row = (overrides: Partial<ElementInfo> = {}) =>
      frame({
        computedStyles: { display: "flex", width: "120px", height: "40px" },
        isFlexContainer: true,
        ...overrides,
      });
    const slot = (
      info: ElementInfo,
      count = 1,
      capabilities: Partial<LayoutSelectionCapabilities> = {},
    ) => {
      const { rows } = availability(info, count, capabilities);
      return { button: rows.addAutoLayout, section: rows.autoLayoutSection };
    };

    it("offers only the button for a frame without auto layout", () => {
      expect(slot(frame())).toEqual({ button: true, section: false });
    });

    it("offers only the section for flex and for grid", () => {
      expect(slot(row())).toEqual({ button: false, section: true });
      expect(
        slot(
          frame({
            computedStyles: { display: "grid", width: "120px", height: "40px" },
            isGridContainer: true,
          }),
        ),
      ).toEqual({ button: false, section: true });
    });

    it("keeps the section open, and the button away, once Freeform is chosen inside it", () => {
      expect(slot(frame(), 1, { autoLayoutOpen: true })).toEqual({
        button: false,
        section: true,
      });
    });

    it("offers the button, not the section, to a multi-selection of plain frames", () => {
      expect(slot(frame(), 2)).toEqual({ button: true, section: false });
    });

    it("keeps a mixed-display multi-selection editable in the section", () => {
      const mixed = frame({
        computedStyles: { display: "Mixed", width: "120px", height: "40px" },
      });
      expect(slot(mixed, 2)).toEqual({ button: false, section: true });
    });

    it("offers only the button to text, groups, and children of an auto layout", () => {
      expect(slot(text())).toEqual({ button: true, section: false });
      expect(slot(element({ isGroup: true }))).toEqual({
        button: true,
        section: false,
      });
      expect(slot(text(inFlexParent()))).toEqual({
        button: true,
        section: false,
      });
    });

    it("offers neither when the editor cannot add auto layout and the frame has none", () => {
      expect(slot(frame(), 1, { canAddAutoLayout: false })).toEqual({
        button: false,
        section: false,
      });
    });

    it("never offers both", () => {
      for (const info of [frame(), row(), text(), element({ isGroup: true })]) {
        for (const open of [false, true]) {
          for (const count of [1, 2, 3]) {
            const { button, section } = slot(info, count, {
              autoLayoutOpen: open,
            });
            expect(button && section).toBe(false);
          }
        }
      }
    });
  });

  // oracle-change: W and H sit in Layout for every layer, so an Auto layout section never takes the size row over
  it("sizes every layer inside Layout, with or without an Auto layout section", () => {
    expect(availability(text()).rows.size).toBe(true);
    expect(availability(frame()).rows.size).toBe(true);
    expect(
      availability(
        frame({ isFlexContainer: true, computedStyles: { display: "flex" } }),
      ).rows.size,
    ).toBe(true);
  });

  describe("constraints need a parent frame and an absolutely positioned layer", () => {
    const constraints = (
      info: ElementInfo,
      selected: readonly ElementInfo[] = [info],
    ) =>
      layoutAvailability(
        layoutSelectionFacts(info, selected.length, selected),
        allCapabilities,
      ).rows.constraints;
    const inGridParent = (overrides: Partial<ElementInfo> = {}) => ({
      parentDisplay: "grid",
      parentLayout: { display: "grid" },
      ...overrides,
    });
    const absolute = { computedStyles: { position: "absolute" } };

    it("hides them for a top-level frame with no parent to constrain against", () => {
      expect(constraints(frame({ parentIsDocumentRoot: true }))).toBe(false);
      expect(
        constraints(
          frame({
            parentBoundingRect: undefined,
            parentAutoLayout: undefined,
          }),
        ),
      ).toBe(false);
    });

    it("shows them for an absolute child of a freeform frame, including text at the screen root and a group", () => {
      expect(constraints(frame(absoluteStyles))).toBe(true);
      expect(constraints(text(absolute))).toBe(true);
      expect(constraints(element({ isGroup: true, ...absolute }))).toBe(true);
    });

    // oracle-change: an in-flow static child of a block frame has nothing to pin, so it no longer shows constraints
    it("hides them for a static child of a block frame", () => {
      expect(constraints(frame())).toBe(false);
      expect(constraints(text())).toBe(false);
      expect(constraints(element({ isGroup: true }))).toBe(false);
    });

    it("hides them for an in-flow child of a flex or grid parent", () => {
      expect(constraints(text(inFlexParent()))).toBe(false);
      expect(constraints(text(inGridParent()))).toBe(false);
    });

    it("shows them once that child is absolute", () => {
      expect(constraints(text(inFlexParent(absolute)))).toBe(true);
      expect(constraints(text(inGridParent(absolute)))).toBe(true);
    });

    it("hides them for a shape inside an SVG", () => {
      expect(
        constraints(
          text({
            svgShapeOffset: { x: 0, y: 0 } as ElementInfo["svgShapeOffset"],
          }),
        ),
      ).toBe(false);
    });

    it("needs every selected layer to qualify", () => {
      const child = frame(absoluteStyles);
      const flowChild = text(inFlexParent());
      expect(constraints(child, [child, text(absolute)])).toBe(true);
      expect(constraints(child, [child, flowChild])).toBe(false);
      expect(
        constraints(child, [child, frame({ parentIsDocumentRoot: true })]),
      ).toBe(false);
      // oracle-change: a mixed position may include static layers, so constraints stay hidden
      expect(
        constraints(frame({ computedStyles: { position: "Mixed" } })),
      ).toBe(false);
    });
  });

  describe("absolute position override", () => {
    const absoluteInFlex = () =>
      text(
        inFlexParent({
          computedStyles: { display: "block", position: "absolute" },
        }),
      );

    it("belongs only to a child of an auto layout parent", () => {
      expect(availability(text(inFlexParent())).header.absolutePosition).toBe(
        true,
      );
      expect(availability(absoluteInFlex()).header.absolutePosition).toBe(true);
      expect(
        availability(
          text({
            isFlexChild: true,
            parentDisplay: "grid",
            parentLayout: { display: "grid" },
          }),
        ).header.absolutePosition,
      ).toBe(true);
    });

    it("never applies to a top-level frame, even though the board places it absolutely", () => {
      const boardFrame = frame({
        computedStyles: { display: "block", position: "absolute" },
        parentBoundingRect: undefined,
        parentIsDocumentRoot: true,
      });
      expect(availability(boardFrame).header.absolutePosition).toBe(false);
      const facts = layoutSelectionFacts(boardFrame, 1);
      expect(facts.absoluteOverride).toBe(false);
    });

    it("never applies to a layer in a freeform parent, absolute or not", () => {
      for (const position of ["static", "relative", "absolute"]) {
        const layer = text({ computedStyles: { position } });
        expect(availability(layer).header.absolutePosition).toBe(false);
        expect(layoutSelectionFacts(layer, 1).absoluteOverride).toBe(false);
      }
    });

    it("reads as on only for an absolute child of an auto layout parent", () => {
      expect(
        layoutSelectionFacts(text(inFlexParent()), 1).absoluteOverride,
      ).toBe(false);
      expect(layoutSelectionFacts(absoluteInFlex(), 1).absoluteOverride).toBe(
        true,
      );
      expect(
        layoutSelectionFacts(
          text(
            inFlexParent({
              computedStyles: { display: "block", position: "fixed" },
            }),
          ),
          1,
        ).absoluteOverride,
      ).toBe(true);
    });

    it("is hidden for an SVG shape and for a multi-selection", () => {
      expect(
        availability(
          text(
            inFlexParent({
              svgShapeOffset: { x: 0, y: 0 } as ElementInfo["svgShapeOffset"],
            }),
          ),
        ).header.absolutePosition,
      ).toBe(false);
      expect(
        availability(text(inFlexParent()), 2).header.absolutePosition,
      ).toBe(false);
    });
  });

  it("offers Tidy up only to a multi-selection the editor says it would move", () => {
    expect(availability(frame(), 2).header.tidyUp).toBe(true);
    expect(
      availability(frame(), 2, { tidyUpApplies: false }).header.tidyUp,
    ).toBe(false);
    expect(availability(frame(), 1).header.tidyUp).toBe(false);
  });

  it("enables Distribute from three layers, disables it at two, and hides it for one", () => {
    expect(availability(frame(), 1).header.distribute).toBe("hidden");
    expect(availability(frame(), 2).header.distribute).toBe("disabled");
    expect(availability(frame(), 3).header.distribute).toBe("enabled");
    expect(availability(frame(), 5).header.distribute).toBe("enabled");
    expect(
      availability(frame(), 3, { canDistribute: false }).header.distribute,
    ).toBe("disabled");
  });

  it("treats a group as a layer that sizes itself in Layout", () => {
    const group = element({ isGroup: true, ...absoluteStyles });
    expect(availability(group).rows.size).toBe(true);
    expect(availability(group).rows.constraints).toBe(true);
  });

  it("keeps a mixed selection's rows driven by the merged element", () => {
    const mixed = frame({
      computedStyles: {
        display: "Mixed",
        position: "Mixed",
        width: "Mixed",
        height: "Mixed",
      },
    });
    const result = availability(mixed, 3);
    expect(result.header.distribute).toBe("enabled");
    // oracle-change: a mixed position may include static layers, so constraints stay hidden until every layer is absolute
    expect(result.rows.constraints).toBe(false);
    expect(result.header.absolutePosition).toBe(false);
  });
});
