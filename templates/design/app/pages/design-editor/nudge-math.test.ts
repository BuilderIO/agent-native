import { getNudgeDelta } from "@shared/canvas-math";
import { describe, expect, it } from "vitest";

import {
  planSharedMoves,
  type Linear2D,
  type MeasuredAlignNode,
} from "./layout-operations";

function req<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing");
  return value;
}

const BLOCKS: Array<[string, Linear2D]> = [
  ["plain", { a: 1, b: 0, c: 0, d: 1 }],
  ["scaled 4x", { a: 4, b: 0, c: 0, d: 4 }],
  ["scaled 0.25x", { a: 0.25, b: 0, c: 0, d: 0.25 }],
  ["rotated 90", { a: 0, b: 1, c: -1, d: 0 }],
  [
    "rotated 30",
    {
      a: Math.cos(Math.PI / 6),
      b: Math.sin(Math.PI / 6),
      c: -Math.sin(Math.PI / 6),
      d: Math.cos(Math.PI / 6),
    },
  ],
  ["flipped y", { a: 1, b: 0, c: 0, d: -1 }],
];

function absolute(
  id: string,
  offsetToShared: Linear2D,
  selectedAncestorId: string | null = null,
  left = 10,
  top = 20,
): MeasuredAlignNode {
  const axis = { start: "set", end: "auto", size: "set", sizePx: 40 } as const;
  return {
    id,
    rect: { x: 0, y: 0, width: 40, height: 40 },
    parentBox: null,
    parentStableId: null,
    offsetToShared,
    layout: {
      kind: "offset",
      position: "absolute",
      left,
      top,
      x: axis,
      y: axis,
    },
    selectedAncestorId,
    movesNestedLayers: false,
  };
}

function movedBy(
  node: MeasuredAlignNode,
  patch: ReadonlyArray<readonly [string, string]>,
) {
  if (node.layout.kind !== "offset") throw new Error("offset layout expected");
  const left = Number.parseFloat(
    patch.find(([p]) => p === "left")?.[1] ?? `${node.layout.left}`,
  );
  const top = Number.parseFloat(
    patch.find(([p]) => p === "top")?.[1] ?? `${node.layout.top}`,
  );
  const dl = left - node.layout.left;
  const dt = top - node.layout.top;
  const m = node.offsetToShared;
  return { dx: m.a * dl + m.c * dt, dy: m.b * dl + m.d * dt };
}

const KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] as const;

describe("arrow nudges in any containing block", () => {
  it.each(BLOCKS)(
    "moves a layer by exactly the nudge in a %s block",
    (_name, matrix) => {
      for (const key of KEYS) {
        for (const shiftKey of [false, true]) {
          const { dx, dy } = getNudgeDelta(key, { shiftKey });
          const node = absolute("a", matrix);
          const plan = planSharedMoves([node], new Map([["a", { dx, dy }]]));
          if (plan.status !== "planned") throw new Error("expected a plan");
          const moved = movedBy(node, plan.patches.get("a") ?? []);
          expect(moved.dx).toBeCloseTo(dx, 4);
          expect(moved.dy).toBeCloseTo(dy, 4);
        }
      }
    },
  );

  it("uses 1px and 10px steps, signed by direction", () => {
    expect(getNudgeDelta("ArrowLeft", {}).dx).toBe(-1);
    expect(getNudgeDelta("ArrowUp", { shiftKey: true }).dy).toBe(-10);
    expect(getNudgeDelta("ArrowRight", { shiftKey: true }).dx).toBe(10);
    expect(Object.is(getNudgeDelta("ArrowRight", {}).dy, -0)).toBe(false);
  });
});

describe("multi-selection moves", () => {
  it("moves layers from different containing blocks by the same shared delta", () => {
    const nodes = BLOCKS.map(([name, matrix]) => absolute(name, matrix));
    const deltas = new Map(nodes.map((node) => [node.id, { dx: 10, dy: -1 }]));
    const plan = planSharedMoves(nodes, deltas);
    if (plan.status !== "planned") throw new Error("expected a plan");
    for (const node of nodes) {
      const moved = movedBy(node, plan.patches.get(node.id) ?? []);
      expect(moved.dx).toBeCloseTo(10, 4);
      expect(moved.dy).toBeCloseTo(-1, 4);
    }
  });

  it("does not move a selected layer a second time when its selected ancestor moves", () => {
    const parent = absolute("parent", req(BLOCKS[0])[1]);
    const child = absolute("child", req(BLOCKS[0])[1], "parent");
    const delta = { dx: 1, dy: 0 };
    const plan = planSharedMoves(
      [parent, child],
      new Map([
        ["parent", delta],
        ["child", delta],
      ]),
    );
    if (plan.status !== "planned") throw new Error("expected a plan");
    expect(plan.patches.has("parent")).toBe(true);
    expect(plan.patches.has("child")).toBe(false);
  });

  it("moves in whole px on the pixel grid and keeps sub-pixel precision off it", () => {
    const grid = planSharedMoves(
      [absolute("a", req(BLOCKS[3])[1])],
      new Map([["a", { dx: 1, dy: 0 }]]),
    );
    const off = planSharedMoves(
      [absolute("a", req(BLOCKS[4])[1])],
      new Map([["a", { dx: 1, dy: 0 }]]),
    );
    if (grid.status !== "planned" || off.status !== "planned")
      throw new Error("plan");
    for (const [, value] of grid.patches.get("a") ?? []) {
      expect(Number.parseFloat(value) % 1).toBe(0);
    }
    expect(
      (off.patches.get("a") ?? []).some(
        ([, value]) => Number.parseFloat(value) % 1 !== 0,
      ),
    ).toBe(true);
  });
});
