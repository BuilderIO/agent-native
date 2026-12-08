import { describe, expect, it } from "vitest";

import {
  alignSharedDelta,
  computeAlignedPositions,
  computeDistributedPositions,
  computeTidyPositions,
  invertLinear,
  offsetStylePatch,
  type AlignableRect,
  type Linear2D,
} from "./layout-operations";

function req<T>(value: T | null | undefined): T {
  if (value === null || value === undefined)
    throw new Error("fixture value missing");
  return value;
}

const rect = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
): AlignableRect => ({ id, x, y, width, height });

function applyHorizontal(
  rects: readonly AlignableRect[],
  moves: ReadonlyMap<string, { x?: number; y?: number }>,
) {
  return rects.map((r) => ({ ...r, x: moves.get(r.id)?.x ?? r.x }));
}

function gaps(rects: readonly AlignableRect[]) {
  const sorted = [...rects].sort((a, b) => a.x - b.x);
  return sorted
    .slice(1)
    .map((r, i) => r.x - (req(sorted[i]).x + req(sorted[i]).width));
}

describe("computeAlignedPositions", () => {
  const bounds = { x: 100, y: 50, width: 400, height: 300 };
  const rects = [rect("a", 120, 70, 40, 20), rect("b", 300, 200, 100, 60)];

  it.each([
    ["left", { a: { x: 100 }, b: { x: 100 } }],
    ["right", { a: { x: 460 }, b: { x: 400 } }],
    ["center-h", { a: { x: 280 }, b: { x: 250 } }],
    ["top", { a: { y: 50 }, b: { y: 50 } }],
    ["bottom", { a: { y: 330 }, b: { y: 290 } }],
    ["center-v", { a: { y: 190 }, b: { y: 170 } }],
  ] as const)("places every layer on the %s edge", (edge, expected) => {
    const result = computeAlignedPositions(rects, bounds, edge);
    expect(Object.fromEntries(result)).toEqual(expected);
  });

  it("is idempotent", () => {
    const first = computeAlignedPositions(rects, bounds, "center-h");
    const moved = rects.map((r) => ({ ...r, x: first.get(r.id)?.x ?? r.x }));
    expect(computeAlignedPositions(moved, bounds, "center-h").size).toBe(0);
  });
});

describe("alignSharedDelta", () => {
  it("aligns a rotated layer's painted bounds, not its layout box", () => {
    const painted = { x: 10, y: 10, width: 141.4, height: 141.4 };
    const parent = { x: 0, y: 0, width: 400, height: 300 };
    expect(alignSharedDelta(painted, parent, "left")).toEqual({
      dx: -10,
      dy: 0,
    });
    const right = alignSharedDelta(painted, parent, "right");
    expect(painted.x + right.dx + painted.width).toBeCloseTo(400);
    const middle = alignSharedDelta(painted, parent, "center-v");
    expect(painted.y + middle.dy + painted.height / 2).toBeCloseTo(150);
  });

  it("respects a parent whose padding box is offset by borders", () => {
    const painted = { x: 30, y: 30, width: 20, height: 20 };
    const paddingBox = { x: 105, y: 103, width: 190, height: 194 };
    const left = alignSharedDelta(painted, paddingBox, "left");
    expect(painted.x + left.dx).toBe(105);
    const bottom = alignSharedDelta(painted, paddingBox, "bottom");
    expect(painted.y + bottom.dy + painted.height).toBe(297);
  });
});

describe("computeDistributedPositions", () => {
  it("makes the gaps equal and keeps both outer layers fixed", () => {
    const rects = [
      rect("a", 0, 0, 50, 10),
      rect("b", 70, 0, 20, 10),
      rect("c", 95, 0, 100, 10),
      rect("d", 300, 0, 30, 10),
    ];
    const moved = applyHorizontal(
      rects,
      computeDistributedPositions(rects, "horizontal"),
    );
    const spread = gaps(moved);
    expect(Math.max(...spread) - Math.min(...spread)).toBeLessThanOrEqual(1);
    expect(req(moved[0]).x).toBe(0);
    expect(req(moved[3]).x).toBe(300);
  });

  it("orders by position, not by input order", () => {
    const rects = [
      rect("c", 200, 0, 20, 10),
      rect("a", 0, 0, 20, 10),
      rect("b", 30, 0, 20, 10),
    ];
    const result = computeDistributedPositions(rects, "horizontal");
    expect(result.get("b")).toEqual({ x: 100 });
    expect(result.has("a")).toBe(false);
    expect(result.has("c")).toBe(false);
  });

  it("keeps the outer span when a wide layer starts first but another starts last", () => {
    const rects = [
      rect("wide", 0, 0, 1000, 10),
      rect("b", 10, 0, 10, 10),
      rect("c", 20, 0, 10, 10),
    ];
    const moved = applyHorizontal(
      rects,
      computeDistributedPositions(rects, "horizontal"),
    );
    const right = Math.max(...moved.map((r) => r.x + r.width));
    const left = Math.min(...moved.map((r) => r.x));
    expect(left).toBe(0);
    expect(right).toBe(1000);
  });

  it("is idempotent and a no-op below three layers", () => {
    const rects = [
      rect("a", 0, 0, 10, 10),
      rect("b", 17, 0, 10, 10),
      rect("c", 90, 0, 10, 10),
    ];
    const once = applyHorizontal(
      rects,
      computeDistributedPositions(rects, "horizontal"),
    );
    expect(computeDistributedPositions(once, "horizontal").size).toBe(0);
    expect(
      computeDistributedPositions(rects.slice(0, 2), "horizontal").size,
    ).toBe(0);
  });

  it("distributes vertically with differing heights", () => {
    const rects = [
      rect("a", 0, 0, 10, 40),
      rect("b", 0, 50, 10, 10),
      rect("c", 0, 200, 10, 20),
    ];
    const result = computeDistributedPositions(rects, "vertical");
    const total = 220 - 0 - (40 + 10 + 20);
    expect(result.get("b")).toEqual({ y: Math.round(40 + total / 2) });
  });
});

describe("computeTidyPositions", () => {
  it("leaves an already tidy row alone", () => {
    const rects = [
      rect("a", 0, 0, 50, 50),
      rect("b", 74, 0, 50, 50),
      rect("c", 148, 0, 50, 50),
    ];
    expect(computeTidyPositions(rects).size).toBe(0);
  });

  it("closes an uneven row to its widest gap on one baseline", () => {
    const rects = [
      rect("a", 0, 0, 50, 50),
      rect("b", 60, 3, 50, 50),
      rect("c", 150, 0, 50, 50),
    ];
    const result = computeTidyPositions(rects);
    expect(result.get("b")).toEqual({ x: 90, y: 0 });
    expect(result.get("c")).toEqual({ x: 180, y: 0 });
  });

  it("never lays a grid out on top of itself when sizes differ", () => {
    const rects = [
      rect("a", 0, 0, 200, 40),
      rect("b", 300, 0, 50, 40),
      rect("c", 0, 100, 50, 90),
      rect("d", 300, 100, 50, 40),
    ];
    const result = computeTidyPositions(rects);
    const placed = rects.map((r) => ({ ...r, ...(result.get(r.id) ?? {}) }));
    for (const [i, first] of placed.entries()) {
      for (const second of placed.slice(i + 1)) {
        const overlaps =
          first.x < second.x + second.width &&
          second.x < first.x + first.width &&
          first.y < second.y + second.height &&
          second.y < first.y + first.height;
        expect(overlaps).toBe(false);
      }
    }
  });

  it("is idempotent", () => {
    const rects = [
      rect("a", 0, 0, 80, 40),
      rect("b", 100, 10, 60, 40),
      rect("c", 40, 120, 90, 30),
      rect("d", 200, 110, 50, 60),
    ];
    const first = computeTidyPositions(rects);
    const placed = rects.map((r) => ({ ...r, ...(first.get(r.id) ?? {}) }));
    expect(computeTidyPositions(placed).size).toBe(0);
  });
});

describe("offsetStylePatch and invertLinear", () => {
  const layout = {
    kind: "offset" as const,
    position: "absolute" as const,
    left: 40,
    top: 20,
    x: {
      start: "set" as const,
      end: "auto" as const,
      size: "set" as const,
      sizePx: 100,
    },
    y: {
      start: "set" as const,
      end: "auto" as const,
      size: "set" as const,
      sizePx: 50,
    },
  };

  it("moves by whole pixels on a plain pixel grid and drops sub-half-pixel deltas", () => {
    expect(offsetStylePatch(layout, { dx: 10.4, dy: 0.3 })).toEqual([
      ["left", "50px"],
    ]);
    expect(offsetStylePatch(layout, { dx: 0.3, dy: -0.4 })).toEqual([]);
  });

  it("round-trips a shared-space move through a rotated, scaled parent", () => {
    const angle = (30 * Math.PI) / 180;
    const parent: Linear2D = {
      a: 1.5 * Math.cos(angle),
      b: 1.5 * Math.sin(angle),
      c: -1.5 * Math.sin(angle),
      d: 1.5 * Math.cos(angle),
    };
    const shared = { dx: 37, dy: -12 };
    const local = invertLinear(parent, shared);
    if (!local) throw new Error("parent should invert");
    expect(parent.a * local.dx + parent.c * local.dy).toBeCloseTo(shared.dx);
    expect(parent.b * local.dx + parent.d * local.dy).toBeCloseTo(shared.dy);
    const patch = offsetStylePatch(layout, local, parent);
    expect(req(patch[0])[1]).toMatch(/^\d+(\.\d+)?px$/);
  });

  it("refuses a singular parent instead of inventing a delta", () => {
    expect(
      invertLinear({ a: 0, b: 0, c: 0, d: 1 }, { dx: 1, dy: 1 }),
    ).toBeNull();
    expect(
      invertLinear({ a: Number.NaN, b: 0, c: 0, d: 1 }, { dx: 1, dy: 1 }),
    ).toBeNull();
  });

  it("does not accumulate drift over repeated one-pixel nudges", () => {
    let left = 40;
    for (let step = 0; step < 100; step += 1) {
      const patch = offsetStylePatch({ ...layout, left }, { dx: 1, dy: 0 });
      left = Number.parseFloat(req(patch[0])[1]);
    }
    expect(left).toBe(140);
  });
});
