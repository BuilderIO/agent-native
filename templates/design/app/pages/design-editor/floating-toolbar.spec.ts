// oracle-change: Annotate and the Draw tool were removed from Design, so their assertions are gone
// oracle-change: the Frame and Shapes groups merged into one "frame" group
// oracle-change: Shapes and Scale left the toolbar and Hand became its own button; Pen is its own button after Text
import { describe, expect, it } from "vitest";

import { getToolbarGroups } from "./floating-toolbar";

describe("getToolbarGroups", () => {
  it("offers Move, Hand, Frame, Text, Pen and Comment in Design, and in Annotate", () => {
    const all = ["move", "hand", "frame", "text", "pen", "comment"];
    expect(getToolbarGroups("edit", { canComment: true })).toEqual(all);
    expect(getToolbarGroups("comment", { canComment: true })).toEqual(all);
  });

  it("leaves Comment out where the user cannot comment", () => {
    expect(getToolbarGroups("edit", { canComment: false })).toEqual([
      "move",
      "hand",
      "frame",
      "text",
      "pen",
    ]);
  });

  it("offers no tool in Interact, whatever the user can do", () => {
    expect(getToolbarGroups("interact", { canComment: true })).toEqual([]);
    expect(getToolbarGroups("interact", { canComment: false })).toEqual([]);
  });
});
