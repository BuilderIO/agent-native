import { canvasToScreenPoint, screenToCanvasPoint } from "@shared/canvas-math";
import { describe, expect, it } from "vitest";

import type { ElementInfo } from "../types";
import {
  authoredPositionPatch,
  measuredPositionValue,
} from "./position-patches";

function req<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing");
  return value;
}

type Matrix = { a: number; b: number; c: number; d: number };

const ROTATE_30 = {
  a: Math.cos(Math.PI / 6),
  b: Math.sin(Math.PI / 6),
  c: -Math.sin(Math.PI / 6),
  d: Math.cos(Math.PI / 6),
};

const BLOCKS: Array<[string, Matrix]> = [
  ["plain", { a: 1, b: 0, c: 0, d: 1 }],
  ["scaled 2x", { a: 2, b: 0, c: 0, d: 2 }],
  ["scaled 0.25x", { a: 0.25, b: 0, c: 0, d: 0.25 }],
  ["rotated 90", { a: 0, b: 1, c: -1, d: 0 }],
  ["flipped x", { a: -1, b: 0, c: 0, d: 1 }],
  ["rotated 30", ROTATE_30],
];

function layerIn(
  matrix: Matrix,
  local: { left: number; top: number },
  frame: { x: number; y: number },
): ElementInfo {
  const origin = { x: frame.x + 40, y: frame.y + 25 };
  return {
    tagName: "div",
    classes: [],
    computedStyles: {
      position: "absolute",
      left: `${local.left}px`,
      top: `${local.top}px`,
    },
    inlineStyles: {
      position: "absolute",
      left: `${local.left}px`,
      top: `${local.top}px`,
    },
    boundingRect: {
      x: origin.x + matrix.a * local.left + matrix.c * local.top,
      y: origin.y + matrix.b * local.left + matrix.d * local.top,
      width: 30,
      height: 20,
    },
    positionReferenceRect: { x: frame.x, y: frame.y, width: 800, height: 600 },
    positionContainingBlockOrigin: origin,
    positionContainingBlockTransform: matrix,
    isFlexChild: false,
    isFlexContainer: false,
  } as ElementInfo;
}

function applied(
  element: ElementInfo,
  patch: Partial<Record<"left" | "top", string>>,
) {
  const matrix = req(element.positionContainingBlockTransform);
  const left = Number.parseFloat(
    patch.left ?? req(element.computedStyles.left),
  );
  const top = Number.parseFloat(patch.top ?? req(element.computedStyles.top));
  const before = {
    left: Number.parseFloat(req(element.computedStyles.left)),
    top: Number.parseFloat(req(element.computedStyles.top)),
  };
  const dl = left - before.left;
  const dt = top - before.top;
  return {
    ...element,
    computedStyles: {
      ...element.computedStyles,
      left: `${left}px`,
      top: `${top}px`,
    },
    inlineStyles: {
      ...element.inlineStyles,
      left: `${left}px`,
      top: `${top}px`,
    },
    boundingRect: {
      ...element.boundingRect,
      x: element.boundingRect.x + matrix.a * dl + matrix.c * dt,
      y: element.boundingRect.y + matrix.b * dl + matrix.d * dt,
    },
  } as ElementInfo;
}

const FRAMES = [
  { x: 0, y: 0 },
  { x: -3535, y: 12 },
  { x: 4096.5, y: -9000.25 },
];

describe("X and Y write then read", () => {
  it.each(BLOCKS)(
    "reads back the value it wrote in a %s block",
    (_name, matrix) => {
      for (const frame of FRAMES) {
        for (const axis of ["x", "y"] as const) {
          for (const target of [0, 17, -250, 1234]) {
            const layer = layerIn(matrix, { left: 12, top: 34 }, frame);
            const patch = authoredPositionPatch(layer, axis, target);
            const after = applied(layer, patch);
            expect(
              Number.parseFloat(measuredPositionValue(after, axis)),
            ).toBeCloseTo(target, 1);
            const other = axis === "x" ? "y" : "x";
            expect(
              Number.parseFloat(measuredPositionValue(after, other)),
            ).toBeCloseTo(
              Number.parseFloat(measuredPositionValue(layer, other)),
              2,
            );
          }
        }
      }
    },
  );

  it("leaves a fractional X read as written within the displayed precision", () => {
    const layer = layerIn(
      req(BLOCKS[0])[1],
      { left: 12, top: 34 },
      req(FRAMES[0]),
    );
    const after = applied(layer, authoredPositionPatch(layer, "x", 100.25));
    expect(Number.parseFloat(measuredPositionValue(after, "x"))).toBeCloseTo(
      Math.round(100.25),
      5,
    );
  });
});

describe("repeated nudges", () => {
  it.each(BLOCKS)(
    "1px nudges accumulate without drift in a %s block",
    (_name, matrix) => {
      let layer = layerIn(matrix, { left: 12, top: 34 }, { x: 0, y: 0 });
      const startX = Number.parseFloat(measuredPositionValue(layer, "x"));
      for (let i = 1; i <= 200; i += 1) {
        const next = startX + i;
        layer = applied(layer, authoredPositionPatch(layer, "x", next));
      }
      expect(Number.parseFloat(measuredPositionValue(layer, "x"))).toBeCloseTo(
        startX + 200,
        2,
      );
      expect(Number.parseFloat(measuredPositionValue(layer, "y"))).toBeCloseTo(
        Number.parseFloat(
          measuredPositionValue(
            layerIn(matrix, { left: 12, top: 34 }, { x: 0, y: 0 }),
            "y",
          ),
        ),
        2,
      );
    },
  );
});

describe("screen and canvas coordinates", () => {
  it.each([25, 50, 100, 200, 12.5, 3200])(
    "round-trips at %d%% zoom",
    (zoom) => {
      const camera = { x: -1234.5, y: 987.25, zoom };
      for (const point of [
        { x: 0, y: 0 },
        { x: -3535, y: -3535 },
        { x: 4096.123456, y: -0.000001 },
        { x: 1e7, y: -1e7 },
      ]) {
        const back = screenToCanvasPoint(
          canvasToScreenPoint(point, camera, { x: 56, y: 40 }, 64),
          camera,
          { x: 56, y: 40 },
          64,
        );
        expect(back.x).toBeCloseTo(point.x, 5);
        expect(back.y).toBeCloseTo(point.y, 5);
      }
    },
  );
});
