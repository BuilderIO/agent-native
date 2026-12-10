import { describe, expect, it } from "vitest";

import { screenEditorMode } from "./screen-editor-mode";

describe("screenEditorMode", () => {
  it("picks a running app in place and edits every other AN Studio screen", () => {
    expect(
      screenEditorMode({
        mode: "edit",
        anStudioCanvas: true,
        isRunningApp: true,
      }),
    ).toBe("interact");
    expect(
      screenEditorMode({
        mode: "interact",
        anStudioCanvas: true,
        isRunningApp: false,
      }),
    ).toBe("edit");
  });

  it("keeps the editor mode for plain Design files", () => {
    expect(
      screenEditorMode({
        mode: "comment",
        anStudioCanvas: false,
        isRunningApp: false,
      }),
    ).toBe("comment");
    expect(
      screenEditorMode({
        mode: "interact",
        anStudioCanvas: false,
        isRunningApp: true,
      }),
    ).toBe("interact");
  });
});
