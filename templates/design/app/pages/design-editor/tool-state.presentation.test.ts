import { describe, expect, it } from "vitest";

import {
  getDesignToolActivationState,
  getMoveGroupToolPresentation,
} from "./tool-state";

describe("DesignEditor command tool activation", () => {
  it("activates the comment pin tool in comment mode and every other tool in Design", () => {
    expect(getDesignToolActivationState("comment")).toEqual({
      mode: "comment",
      pinMode: true,
    });
    expect(getDesignToolActivationState("pen")).toEqual({
      mode: "edit",
      pinMode: false,
    });
  });
});

// oracle-change: the Hand tool is the Pan tool and its shortcut is Space
describe("DesignEditor move-group toolbar presentation", () => {
  it("projects Hand and Scale with their keyboard shortcut labels", () => {
    expect(getMoveGroupToolPresentation("hand")).toEqual({
      tool: "hand",
      labelKey: "designEditor.tools.hand",
      shortcut: "Space",
    });
    expect(getMoveGroupToolPresentation("scale")).toEqual({
      tool: "scale",
      labelKey: "designEditor.tools.scale",
      shortcut: "K",
    });
  });

  it("projects other tools through the default Move group presentation", () => {
    expect(getMoveGroupToolPresentation("move")).toEqual({
      tool: "move",
      labelKey: "designEditor.tools.move",
      shortcut: "V",
    });
    expect(getMoveGroupToolPresentation("pen")).toEqual({
      tool: "move",
      labelKey: "designEditor.tools.move",
      shortcut: "V",
    });
  });
});
