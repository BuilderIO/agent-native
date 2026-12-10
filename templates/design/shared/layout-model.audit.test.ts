import { describe, expect, it } from "vitest";

import {
  availableSizing,
  inferFlowArrangement,
  layoutPatchesById,
  readLayoutModel,
  writeLayoutChange,
  type LayoutChildrenInput,
  type LayoutNodeInput,
  type LayoutParentInput,
  type LayoutRect,
  type LayoutWrite,
} from "./layout-model";

function req<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing");
  return value;
}

function node(overrides: Partial<LayoutNodeInput> = {}): LayoutNodeInput {
  return { id: "frame", tagName: "div", styles: {}, ...overrides };
}

function child(
  id: string | null,
  rect: LayoutRect | null,
  overrides: Partial<LayoutNodeInput> = {},
): LayoutNodeInput {
  return { id, tagName: "div", styles: {}, rect, ...overrides };
}

function read(children: LayoutNodeInput[]): LayoutChildrenInput {
  return { status: "read", children, looseText: false, complete: true };
}

function model(
  frame: Partial<LayoutNodeInput>,
  children: LayoutChildrenInput,
  parent: LayoutParentInput | null = null,
) {
  return readLayoutModel({ node: node(frame), parent, children });
}

function ok(write: LayoutWrite) {
  if (write.status !== "ok")
    throw new Error(`expected ok, got ${write.reason}`);
  return write;
}

const ROW = {
  styles: { display: "flex", flexDirection: "row" },
  declaredSize: { width: "320px", height: "80px" },
  resolvedSize: { horizontal: 320, vertical: 80 },
};

const hugBoth = {
  kind: "sizing",
  sizing: { horizontal: "hug", vertical: "hug" },
} as const;

describe("Hug availability and writes", () => {
  it("ignores a display:none child that would otherwise need freezing", () => {
    const frame = model(
      ROW,
      read([
        child(
          "hidden",
          { x: 0, y: 0, width: 0, height: 0 },
          {
            styles: { display: "none", flexGrow: "1" },
          },
        ),
        child("shown", { x: 0, y: 0, width: 40, height: 40 }),
      ]),
    );
    expect(availableSizing(frame).horizontal).toContain("hug");
    const write = ok(writeLayoutChange(frame, hugBoth));
    expect(write.children.has("hidden")).toBe(false);
  });

  it("freezes a percentage-width child, which a Hug parent would resolve against its own shrink-wrapped size", () => {
    const frame = model(
      ROW,
      read([
        child(
          "half",
          { x: 0, y: 0, width: 160, height: 40 },
          {
            declaredSize: { width: "50%" },
            resolvedSize: { horizontal: 160 },
          },
        ),
      ]),
    );
    const write = ok(writeLayoutChange(frame, hugBoth));
    expect(write.children.get("half")).toMatchObject({ width: "160px" });
  });

  it("does not freeze percentage-sized absolute children, which add no extent", () => {
    const frame = model(
      ROW,
      read([
        child(
          "badge",
          { x: 0, y: 0, width: 160, height: 40 },
          {
            styles: { position: "absolute" },
            declaredSize: { width: "50%" },
          },
        ),
        child("body", { x: 0, y: 0, width: 40, height: 40 }),
      ]),
    );
    expect(ok(writeLayoutChange(frame, hugBoth)).children.size).toBe(0);
  });

  it("is idempotent: a second Hug on the written result changes nothing", () => {
    const first = ok(
      writeLayoutChange(
        model(
          ROW,
          read([
            child(
              "grow",
              { x: 0, y: 0, width: 100, height: 40 },
              {
                styles: { flexGrow: "1" },
              },
            ),
          ]),
        ),
        hugBoth,
      ),
    );
    const second = ok(
      writeLayoutChange(
        model(
          {
            ...ROW,
            styles: { ...ROW.styles, ...frameStyles(first.frame) },
            declaredSize: { width: "fit-content", height: "fit-content" },
          },
          read([
            child(
              "grow",
              { x: 0, y: 0, width: 100, height: 40 },
              {
                styles: frameStyles(req(first.children.get("grow"))),
                declaredSize: { width: "100px" },
              },
            ),
          ]),
        ),
        hugBoth,
      ),
    );
    expect(second.frame).toEqual(first.frame);
    expect(second.children.size).toBe(0);
  });

  it("a one-entry write: frame and children merge under one patch map", () => {
    const write = ok(
      writeLayoutChange(
        model(
          ROW,
          read([
            child(
              "grow",
              { x: 0, y: 0, width: 100, height: 40 },
              {
                styles: { flexGrow: "1" },
              },
            ),
          ]),
        ),
        hugBoth,
      ),
    );
    const patches = layoutPatchesById(write, "frame");
    expect([...patches.keys()].sort()).toEqual(["frame", "grow"]);
  });
});

function frameStyles(patch: Record<string, string | null>) {
  const styles: Record<string, string> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value !== null) styles[key] = value;
  }
  return styles;
}

describe("auto layout inference", () => {
  const container = { x: 0, y: 0, width: 300, height: 100 };

  it("round-trips: inferred padding and gap reproduce the measured rects", () => {
    const rects = [
      { id: "a", rect: { x: 20, y: 10, width: 50, height: 30 } },
      { id: "b", rect: { x: 90, y: 10, width: 60, height: 30 } },
      { id: "c", rect: { x: 170, y: 10, width: 40, height: 30 } },
    ];
    const flow = req(inferFlowArrangement(container, rects));
    expect(flow.direction).toBe("horizontal");
    let cursor = flow.padding.left;
    for (const { id, rect } of rects) {
      expect(flow.order).toContain(id);
      expect(cursor).toBe(rect.x);
      cursor += rect.width + flow.gap;
    }
  });

  it("is order independent in the measured input", () => {
    const rects = [
      { id: "a", rect: { x: 20, y: 10, width: 50, height: 30 } },
      { id: "b", rect: { x: 90, y: 10, width: 60, height: 30 } },
      { id: "c", rect: { x: 170, y: 10, width: 40, height: 30 } },
    ];
    expect(inferFlowArrangement(container, [...rects].reverse())).toEqual(
      inferFlowArrangement(container, rects),
    );
  });

  it("does not infer padding from overlapping children as negative", () => {
    const flow = req(
      inferFlowArrangement(container, [
        { id: "a", rect: { x: -10, y: -5, width: 50, height: 30 } },
      ]),
    );
    expect(flow.padding.left).toBeGreaterThanOrEqual(0);
    expect(flow.padding.top).toBeGreaterThanOrEqual(0);
  });
});

describe("removing auto layout", () => {
  it("pins every child at the rect it rendered at, so removal is visually a no-op", () => {
    const frame = model(
      ROW,
      read([
        child("a", { x: 10, y: 5, width: 50.4, height: 20 }),
        child("b", { x: 70, y: 5, width: 50, height: 20 }),
      ]),
    );
    const write = ok(writeLayoutChange(frame, { kind: "disable-auto-layout" }));
    expect(write.children.get("a")).toMatchObject({
      position: "absolute",
      left: "10px",
      top: "5px",
      width: "50px",
      height: "20px",
    });
    expect(write.frame).toMatchObject({
      display: "block",
      position: "relative",
    });
  });

  it("does not pin a hidden child at a 0x0 rect that would make it visible later", () => {
    const frame = model(
      ROW,
      read([
        child(
          "hidden",
          { x: 0, y: 0, width: 0, height: 0 },
          {
            styles: { display: "none" },
          },
        ),
      ]),
    );
    const write = ok(writeLayoutChange(frame, { kind: "disable-auto-layout" }));
    expect(write.children.has("hidden")).toBe(false);
  });
});
