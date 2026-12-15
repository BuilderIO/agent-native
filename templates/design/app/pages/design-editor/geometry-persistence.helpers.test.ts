import { describe, expect, it } from "vitest";

import { geometrySnapshotsEqual } from "./geometry-persistence";

describe("geometrySnapshotsEqual", () => {
  it("returns true for two empty maps", () => {
    expect(geometrySnapshotsEqual({}, {})).toBe(true);
  });

  it("returns true for structurally identical maps with different object identity", () => {
    const a = { "screen-a": { x: 0, y: 0, width: 100, height: 100 } };
    const b = { "screen-a": { x: 0, y: 0, width: 100, height: 100 } };
    expect(geometrySnapshotsEqual(a, b)).toBe(true);
  });

  it("returns false when a frame's geometry differs", () => {
    const a = { "screen-a": { x: 0, y: 0 } };
    const b = { "screen-a": { x: 5, y: 0 } };
    expect(geometrySnapshotsEqual(a, b)).toBe(false);
  });

  it("returns false when key counts differ", () => {
    const a = { "screen-a": { x: 0, y: 0 } };
    const b = {
      "screen-a": { x: 0, y: 0 },
      "screen-b": { x: 1, y: 1 },
    };
    expect(geometrySnapshotsEqual(a, b)).toBe(false);
  });

  it("returns false when the same key count has different keys", () => {
    const a = { "screen-a": { x: 0, y: 0 } };
    const b = { "screen-b": { x: 0, y: 0 } };
    expect(geometrySnapshotsEqual(a, b)).toBe(false);
  });
});
