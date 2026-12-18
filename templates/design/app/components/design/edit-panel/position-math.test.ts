import { describe, expect, it } from "vitest";

import type { ElementInfo } from "../types";
import {
  authoredPositionPatch,
  constraintsStylePatch,
  deriveConstraintsValue,
  measuredPositionValue,
} from "./position-patches";

function req<T>(value: T | null | undefined): T {
  if (value === null || value === undefined)
    throw new Error("fixture value missing");
  return value;
}

function layer(
  overrides: { [K in keyof ElementInfo]?: ElementInfo[K] | undefined } = {},
): ElementInfo {
  return {
    tagName: "div",
    classes: [],
    computedStyles: { position: "absolute", left: "20px", top: "30px" },
    inlineStyles: { position: "absolute", left: "20px", top: "30px" },
    boundingRect: { x: 120, y: 230, width: 100, height: 50 },
    parentBoundingRect: { x: 100, y: 200, width: 400, height: 300 },
    isFlexChild: false,
    isFlexContainer: false,
    ...overrides,
  } as ElementInfo;
}

const borderedParent = {
  parentBoundingRect: { x: 100, y: 200, width: 410, height: 308 },
  positionReferenceRect: { x: 100, y: 200, width: 410, height: 308 },
  positionContainingBlockOrigin: { x: 105, y: 204 },
  positionContainingBlockTransform: { a: 1, b: 0, c: 0, d: 1 },
};

describe("X/Y read and write", () => {
  it("reads negative board coordinates and writes them back unchanged", () => {
    const board = layer({
      boundingRect: { x: -3535, y: 12, width: 100, height: 50 },
      parentBoundingRect: undefined,
      positionReferenceRect: { x: 0, y: 0, width: 1280, height: 800 },
      positionContainingBlockOrigin: { x: 0, y: 0 },
      computedStyles: { position: "absolute", left: "-3535px", top: "12px" },
      inlineStyles: { position: "absolute", left: "-3535px", top: "12px" },
    });
    expect(measuredPositionValue(board, "x")).toBe("-3535px");
    expect(authoredPositionPatch(board, "x", -3535)).toMatchObject({
      left: "-3535px",
    });
  });

  it("reads a nested layer relative to its frame and writes the matching left", () => {
    const nested = layer();
    expect(measuredPositionValue(nested, "x")).toBe("20px");
    expect(measuredPositionValue(nested, "y")).toBe("30px");
    expect(authoredPositionPatch(nested, "x", 45)).toEqual({ left: "45px" });
  });

  it("round-trips X through a rotated containing block", () => {
    const angle = (30 * Math.PI) / 180;
    const rotated = layer({
      positionContainingBlockTransform: {
        a: Math.cos(angle),
        b: Math.sin(angle),
        c: -Math.sin(angle),
        d: Math.cos(angle),
      },
    });
    const patch = authoredPositionPatch(rotated, "x", 50);
    const left = Number.parseFloat(req(patch.left));
    const top = Number.parseFloat(req(patch.top));
    const canvasDx =
      Math.cos(angle) * (left - 20) - Math.sin(angle) * (top - 30);
    const canvasDy =
      Math.sin(angle) * (left - 20) + Math.cos(angle) * (top - 30);
    expect(canvasDx).toBeCloseTo(30, 1);
    expect(canvasDy).toBeCloseTo(0, 1);
  });
});

describe("constraints", () => {
  const frame = (
    overrides: { [K in keyof ElementInfo]?: ElementInfo[K] | undefined } = {},
  ) => layer({ computedStyles: {}, inlineStyles: {}, ...overrides });

  it("pins right using the parent's padding box, not its border box", () => {
    const patch = constraintsStylePatch(
      frame({
        ...borderedParent,
        boundingRect: { x: 125, y: 234, width: 100, height: 50 },
      }),
      { horizontal: "right", vertical: "top" },
    );
    expect(patch.left).toBe("auto");
    expect(patch.right).toBe(`${400 - 20 - 100}px`);
    expect(patch.top).toBeUndefined();
  });

  it("measures left from the padding box origin", () => {
    const patch = constraintsStylePatch(
      frame({
        ...borderedParent,
        boundingRect: { x: 125, y: 234, width: 100, height: 50 },
      }),
      { horizontal: "left-right", vertical: "bottom" },
    );
    expect(patch.left).toBe("20px");
    expect(patch.right).toBe("280px");
    expect(patch.width).toBe("auto");
    expect(patch.bottom).toBe(`${300 - 30 - 50}px`);
  });

  it("centres with a calc offset and reads back as centre", () => {
    const patch = constraintsStylePatch(
      frame({ boundingRect: { x: 150, y: 260, width: 100, height: 50 } }),
      { horizontal: "center", vertical: "center" },
    );
    expect(patch.left).toBe("calc(50% + -100px)");
    expect(patch.transform).toBe("translateY(-50%) translateX(-50%)");
    const readBack = deriveConstraintsValue(
      frame({
        computedStyles: {},
        inlineStyles: {
          left: req(patch.left),
          top: req(patch.top),
          transform: req(patch.transform),
        },
      }),
    );
    expect(readBack).toEqual({ horizontal: "center", vertical: "center" });
  });

  it("scale stores percentages of the parent that sum back to the layer's box", () => {
    const patch = constraintsStylePatch(frame(), {
      horizontal: "scale",
      vertical: "scale",
    });
    expect((Number.parseFloat(req(patch.left)) / 100) * 400).toBeCloseTo(20);
    expect((Number.parseFloat(req(patch.width)) / 100) * 400).toBeCloseTo(100);
    expect((Number.parseFloat(req(patch.top)) / 100) * 300).toBeCloseTo(30);
    expect((Number.parseFloat(req(patch.height)) / 100) * 300).toBeCloseTo(50);
  });

  it("converts through a scaled containing block", () => {
    const patch = constraintsStylePatch(
      frame({
        parentBoundingRect: { x: 100, y: 200, width: 800, height: 600 },
        positionReferenceRect: { x: 100, y: 200, width: 800, height: 600 },
        positionContainingBlockOrigin: { x: 100, y: 200 },
        positionContainingBlockTransform: { a: 2, b: 0, c: 0, d: 2 },
        boundingRect: { x: 140, y: 260, width: 200, height: 100 },
      }),
      { horizontal: "right", vertical: "top" },
    );
    expect(patch.right).toBe("280px");
    expect(patch.width).toBe("100px");
  });
});
