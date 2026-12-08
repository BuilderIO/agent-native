import { describe, expect, it } from "vitest";

import {
  pickToolbarFold,
  toolbarFoldCandidates,
  toolbarFoldWidth,
  type ToolbarFoldInput,
} from "./toolbar-fold";

const design = (
  available: number,
  current: ToolbarFoldInput["current"] = null,
): ToolbarFoldInput => ({
  available,
  fixed: 150,
  items: [51, 51, 34, 34, 34, 34],
  overflow: 34,
  steps: "progressive",
  canCompact: false,
  current,
  hysteresis: 8,
});

const interact = (
  available: number,
  current: ToolbarFoldInput["current"] = null,
): ToolbarFoldInput => ({
  available,
  fixed: 400,
  items: [34, 34, 34, 34],
  overflow: 34,
  steps: "all",
  canCompact: true,
  current,
  hysteresis: 8,
});

describe("toolbarFoldCandidates", () => {
  it("folds Design one item at a time and Interact all at once, then compacts", () => {
    expect(
      toolbarFoldCandidates({
        itemCount: 3,
        steps: "progressive",
        canCompact: false,
      }).map((fold) => fold.folded),
    ).toEqual([0, 1, 2, 3]);
    expect(
      toolbarFoldCandidates({ itemCount: 4, steps: "all", canCompact: true }),
    ).toEqual([
      { folded: 0, compact: false },
      { folded: 4, compact: false },
      { folded: 4, compact: true },
    ]);
  });
});

describe("toolbarFoldWidth", () => {
  it("drops the folded items from the end and adds the More tools button", () => {
    expect(toolbarFoldWidth({ folded: 0, compact: false }, design(0))).toBe(
      388,
    );
    expect(toolbarFoldWidth({ folded: 2, compact: false }, design(0))).toBe(
      354,
    );
  });
});

describe("pickToolbarFold", () => {
  it("shows every tool when they fit", () => {
    expect(pickToolbarFold(design(388))).toEqual({
      folded: 0,
      compact: false,
    });
  });

  it("folds Design from the end until the rest fits", () => {
    expect(pickToolbarFold(design(387)).folded).toBe(2);
    expect(pickToolbarFold(design(300)).folded).toBe(4);
    expect(pickToolbarFold(design(10)).folded).toBe(6);
  });

  it("folds all of Interact's tools together, then compacts", () => {
    expect(pickToolbarFold(interact(536))).toEqual({
      folded: 0,
      compact: false,
    });
    expect(pickToolbarFold(interact(535))).toEqual({
      folded: 4,
      compact: false,
    });
    expect(pickToolbarFold(interact(433))).toEqual({
      folded: 4,
      compact: true,
    });
  });

  it("needs the hysteresis to spare before growing, but shrinks at the exact edge", () => {
    const folded = { folded: 2, compact: false };
    expect(pickToolbarFold(design(395, folded)).folded).toBe(2);
    expect(pickToolbarFold(design(396, folded)).folded).toBe(0);
    const full = { folded: 0, compact: false };
    expect(pickToolbarFold(design(388, full)).folded).toBe(0);
    expect(pickToolbarFold(design(387, full)).folded).toBe(2);

    const compact = { folded: 4, compact: true };
    expect(pickToolbarFold(interact(440, compact)).compact).toBe(true);
    expect(pickToolbarFold(interact(442, compact))).toEqual({
      folded: 4,
      compact: false,
    });
  });
});
