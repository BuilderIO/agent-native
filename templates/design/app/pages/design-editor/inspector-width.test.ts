import { describe, expect, it } from "vitest";

import {
  DEFAULT_INSPECTOR_WIDTH,
  fitDockedPanelWidths,
  resolveInspectorWidth,
  snapInspectorDragWidth,
} from "./inspector-width";

// oracle-change: the inspector's minimum width dropped from 280 to 240 to match the Figma app shell; the default stays 280.
describe("inspector width", () => {
  it("opens at 280 and holds stored widths between 240 and 400", () => {
    expect(DEFAULT_INSPECTOR_WIDTH).toBe(280);
    expect(resolveInspectorWidth(240)).toBe(240);
    expect(resolveInspectorWidth(232)).toBe(240);
    expect(resolveInspectorWidth(100)).toBe(240);
    expect(resolveInspectorWidth(900)).toBe(400);
    expect(resolveInspectorWidth(390)).toBe(390);
  });

  it("snaps drags to 8px steps inside the limits", () => {
    expect(snapInspectorDragWidth(283)).toBe(280);
    expect(snapInspectorDragWidth(285)).toBe(288);
    expect(snapInspectorDragWidth(243)).toBe(240);
    expect(snapInspectorDragWidth(236)).toBe(240);
    expect(snapInspectorDragWidth(10)).toBe(240);
    expect(snapInspectorDragWidth(1000)).toBe(400);
  });

  it("narrows the inspector, then the left panel, so the canvas stays visible", () => {
    expect(
      fitDockedPanelWidths({ left: 416, right: 400, viewportWidth: 1440 }),
    ).toEqual({ left: 416, right: 400 });
    expect(
      fitDockedPanelWidths({ left: 416, right: 400, viewportWidth: 1024 }),
    ).toEqual({ left: 416, right: 288 });
    expect(
      fitDockedPanelWidths({ left: 416, right: 400, viewportWidth: 800 }),
    ).toEqual({ left: 320, right: 240 });
    expect(
      fitDockedPanelWidths({ left: 0, right: 400, viewportWidth: 600 }),
    ).toEqual({ left: 0, right: 280 });
  });
});
