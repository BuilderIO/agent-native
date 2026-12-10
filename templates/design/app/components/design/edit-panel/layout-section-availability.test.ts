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
  it("offers a lone freeform frame constraints and its Flow, and no multi-selection actions", () => {
    // oracle-change: constraints belong to absolutely positioned layers only, so the freeform frame is absolute
    const result = availability(frame(absoluteStyles));
    expect(result.header.tidyUp).toBe(false);
    expect(result.header.distribute).toBe("hidden");
    expect(result.rows.constraints).toBe(true);
    // oracle-change: Layout and Auto layout are one section; a freeform frame picks Flex or Grid from Flow instead of an Add auto layout button.
    expect(result.rows.flow).toBe(true);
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

  // oracle-change: Layout and Auto layout merged into one section, so the button/section slot became a single Flow row for every container.
  describe("Flow shows for every frame and never for other layers", () => {
    const flow = (info: ElementInfo, count = 1) =>
      availability(info, count).rows.flow;

    it("shows for freeform, flex and grid frames", () => {
      expect(flow(frame())).toBe(true);
      expect(
        flow(
          frame({
            computedStyles: { display: "flex", width: "120px", height: "40px" },
            isFlexContainer: true,
          }),
        ),
      ).toBe(true);
      expect(
        flow(
          frame({
            computedStyles: { display: "grid", width: "120px", height: "40px" },
            isGridContainer: true,
          }),
        ),
      ).toBe(true);
    });

    it("shows for multi-selections of frames, mixed display included", () => {
      expect(flow(frame(), 2)).toBe(true);
      expect(
        flow(
          frame({
            computedStyles: {
              display: "Mixed",
              width: "120px",
              height: "40px",
            },
          }),
          2,
        ),
      ).toBe(true);
    });

    it("stays away from text, groups, and children of an auto layout", () => {
      expect(flow(text())).toBe(false);
      expect(flow(element({ isGroup: true }))).toBe(false);
      expect(flow(text(inFlexParent()))).toBe(false);
    });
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

  it("treats a group as a layer with constraints and no Flow of its own", () => {
    // oracle-change: every layer has a size row now, so the group check is about Flow
    const group = element({ isGroup: true, ...absoluteStyles });
    expect(availability(group).rows.flow).toBe(false);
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
