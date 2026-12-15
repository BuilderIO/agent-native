import { describe, expect, it } from "vitest";

import type { ElementInfo } from "../types";
import { constraintsStylePatch } from "./position-patches";

function req<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing");
  return value;
}

const px = (value: string | undefined) => Number.parseFloat(req(value));

function aabb(
  width: number,
  height: number,
  degrees: number,
  center: { x: number; y: number },
) {
  const angle = (degrees * Math.PI) / 180;
  const w =
    Math.abs(width * Math.cos(angle)) + Math.abs(height * Math.sin(angle));
  const h =
    Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle));
  return { x: center.x - w / 2, y: center.y - h / 2, width: w, height: h };
}

function matrixFor(degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  return {
    a: Math.cos(angle),
    b: Math.sin(angle),
    c: -Math.sin(angle),
    d: Math.cos(angle),
  };
}

function rotatedLayer(
  degrees: number,
  overrides: { [K in keyof ElementInfo]?: ElementInfo[K] | undefined } = {},
) {
  const m = matrixFor(degrees);
  return {
    tagName: "div",
    classes: [],
    computedStyles: {
      position: "absolute",
      width: "100px",
      height: "50px",
      boxSizing: "border-box",
      transform: `matrix(${m.a}, ${m.b}, ${m.c}, ${m.d}, 0, 0)`,
    },
    inlineStyles: { position: "absolute" },
    boundingRect: aabb(100, 50, degrees, { x: 300, y: 350 }),
    parentBoundingRect: { x: 100, y: 200, width: 400, height: 300 },
    positionReferenceRect: { x: 100, y: 200, width: 400, height: 300 },
    positionContainingBlockOrigin: { x: 100, y: 200 },
    positionContainingBlockTransform: { a: 1, b: 0, c: 0, d: 1 },
    positionContainingBlockSize: { width: 400, height: 300 },
    isFlexChild: false,
    isFlexContainer: false,
    ...overrides,
  } as ElementInfo;
}

describe.each([0, 30, 90, -45, 180])(
  "constraints on a layer rotated %d degrees",
  (degrees) => {
    it("pins right by the layout box so the layer does not resize", () => {
      const patch = constraintsStylePatch(rotatedLayer(degrees), {
        horizontal: "right",
        vertical: "bottom",
      });
      expect(patch.width).toBe("100px");
      expect(patch.height).toBe("50px");
      expect(px(patch.right)).toBeCloseTo(400 - 250, 0);
      expect(px(patch.bottom)).toBeCloseTo(300 - 175, 0);
    });

    it("stretches left-right across the layout box and centres with the same size", () => {
      const stretched = constraintsStylePatch(rotatedLayer(degrees), {
        horizontal: "left-right",
        vertical: "top-bottom",
      });
      expect(px(stretched.left)).toBeCloseTo(150, 0);
      expect(px(stretched.right)).toBeCloseTo(150, 0);
      expect(px(stretched.top)).toBeCloseTo(125, 0);
      expect(px(stretched.bottom)).toBeCloseTo(125, 0);
      const centred = constraintsStylePatch(rotatedLayer(degrees), {
        horizontal: "center",
        vertical: "center",
      });
      expect(centred.left).toBe("50%");
      expect(centred.width).toBe("100px");
      expect(centred.height).toBe("50px");
      expect(centred.transform).toContain("translateY(-50%)");
    });

    it("stores scale as percentages of the layout box", () => {
      const patch = constraintsStylePatch(rotatedLayer(degrees), {
        horizontal: "scale",
        vertical: "scale",
      });
      expect((px(patch.width) / 100) * 400).toBeCloseTo(100);
      expect((px(patch.height) / 100) * 300).toBeCloseTo(50);
      expect((px(patch.left) / 100) * 400).toBeCloseTo(150);
    });
  },
);

describe("constraints inside a rotated containing block", () => {
  it("maps the layer into the block's own px", () => {
    const block = {
      positionContainingBlockTransform: { a: 0, b: 1, c: -1, d: 0 },
      positionContainingBlockOrigin: { x: 500, y: 200 },
      positionContainingBlockSize: { width: 300, height: 400 },
    };
    const layer = rotatedLayer(0, {
      ...block,
      computedStyles: {
        position: "absolute",
        width: "100px",
        height: "50px",
        boxSizing: "border-box",
        transform: "none",
      },
      boundingRect: { x: 420, y: 220, width: 50, height: 100 },
    });
    const patch = constraintsStylePatch(layer, {
      horizontal: "right",
      vertical: "bottom",
    });
    expect(px(patch.right)).toBeCloseTo(300 - 120, 0);
    expect(px(patch.bottom)).toBeCloseTo(400 - 80, 0);
    expect(patch.width).toBe("100px");
    expect(patch.height).toBe("50px");
  });

  it("refuses rather than writing axis-aligned guesses when the block's size is unknown", () => {
    const layer = rotatedLayer(0, {
      positionContainingBlockTransform: { a: 0, b: 1, c: -1, d: 0 },
      positionContainingBlockSize: undefined,
      computedStyles: { position: "absolute", width: "100px", height: "50px" },
    });
    expect(
      constraintsStylePatch(layer, { horizontal: "right", vertical: "top" }),
    ).toEqual({});
  });
});

describe("padding box size", () => {
  it("uses the measured padding box when the borders are not symmetric", () => {
    const layer = rotatedLayer(0, {
      computedStyles: { position: "absolute", transform: "none" },
      inlineStyles: { position: "absolute" },
      parentBoundingRect: { x: 100, y: 200, width: 410, height: 300 },
      positionReferenceRect: { x: 100, y: 200, width: 410, height: 300 },
      positionContainingBlockOrigin: { x: 108, y: 200 },
      positionContainingBlockSize: { width: 400, height: 300 },
      boundingRect: { x: 158, y: 225, width: 100, height: 50 },
    });
    const patch = constraintsStylePatch(layer, {
      horizontal: "right",
      vertical: "top",
    });
    expect(px(patch.right)).toBeCloseTo(400 - 50 - 100, 5);
  });
});
