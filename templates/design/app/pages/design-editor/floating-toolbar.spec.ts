// oracle-change: Annotate and the Draw tool were removed from Design, so their assertions are gone
// oracle-change: the Frame and Shapes groups merged into one "frame" group
import { describe, expect, it } from "vitest";

import {
  getActiveFrameGroupTool,
  getActivePenGroupTool,
  getActiveShapeGroupTool,
  getToolbarGroups,
  isShapeTool,
  resolveGroupTool,
} from "./floating-toolbar";
import type { DesignTool } from "./types";

describe("getToolbarGroups", () => {
  it("offers Move, Frame (with the shapes), Text, Pen and Comment in Design, and in Annotate", () => {
    const all = ["move", "frame", "text", "pen", "comment"];
    expect(getToolbarGroups("edit", { canComment: true })).toEqual(all);
    expect(getToolbarGroups("comment", { canComment: true })).toEqual(all);
  });

  it("leaves Comment out where the user cannot comment", () => {
    expect(getToolbarGroups("edit", { canComment: false })).toEqual([
      "move",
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

describe("getActiveFrameGroupTool", () => {
  it("maps the Frame tool to Frame or Screen by what it draws", () => {
    expect(getActiveFrameGroupTool("frame", "frame")).toBe("frame");
    expect(getActiveFrameGroupTool("frame", "screen")).toBe("screen");
  });

  it.each([
    "move",
    "hand",
    "scale",
    "text",
    "rect",
    "star",
    "pen",
    "comment",
  ] as DesignTool[])("does not claim %s for the Frame group", (tool) => {
    expect(getActiveFrameGroupTool(tool, "frame")).toBeNull();
  });
});

describe("getActiveShapeGroupTool", () => {
  it("maps every shape to itself", () => {
    for (const tool of [
      "rect",
      "line",
      "arrow",
      "ellipse",
      "polygon",
      "star",
    ] as const) {
      expect(getActiveShapeGroupTool(tool)).toBe(tool);
      expect(isShapeTool(tool)).toBe(true);
    }
  });

  it.each([
    "move",
    "frame",
    "text",
    "hand",
    "scale",
    "pen",
    "comment",
  ] as DesignTool[])("does not claim %s for the shape tools", (tool) => {
    expect(getActiveShapeGroupTool(tool)).toBeNull();
    expect(isShapeTool(tool)).toBe(false);
  });
});

describe("getActivePenGroupTool", () => {
  it("maps Pen to Pen", () => {
    expect(getActivePenGroupTool("pen")).toBe("pen");
  });

  it.each(["move", "frame", "text", "rect", "comment"] as DesignTool[])(
    "does not claim %s for the Pen group",
    (tool) => {
      expect(getActivePenGroupTool(tool)).toBeNull();
    },
  );
});

describe("resolveGroupTool", () => {
  const shapes = ["rect", "line", "star"] as const;

  it("arms the tool in use, whatever was used last", () => {
    expect(
      resolveGroupTool({ active: "star", lastUsed: "rect", available: shapes }),
    ).toEqual({ tool: "star", armed: true });
  });

  it("keeps showing the last tool, unarmed, once drawing is over", () => {
    expect(
      resolveGroupTool({ active: null, lastUsed: "line", available: shapes }),
    ).toEqual({ tool: "line", armed: false });
  });

  it("falls back to the group's first tool when the last one is no longer on offer", () => {
    expect(
      resolveGroupTool({
        active: null,
        lastUsed: "line",
        available: ["pen"] as const,
      }),
    ).toEqual({ tool: "pen", armed: false });
  });
});
