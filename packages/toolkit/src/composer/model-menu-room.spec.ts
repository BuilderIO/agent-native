/**
 * The model menu's offset must clear the whole composer, not just the trigger.
 * Example geometry: composer top 268, trigger top 375, so a 6px offset put the menu's
 * bottom at 369 and covered the reply box by 102px; the computed offset (107 + 8) puts it at 259.
 */
import { describe, expect, it } from "vitest";

import { MODEL_MENU_ESTIMATED_HEIGHT, modelMenuRoom } from "./model-menu-room";

const sidebarComposer = {
  triggerTop: 809,
  triggerBottom: 833,
  composerTop: 739,
  viewportHeight: 900,
};
const startScreenComposer = {
  triggerTop: 360,
  triggerBottom: 384,
  composerTop: 286,
  viewportHeight: 900,
};

describe("modelMenuRoom", () => {
  it("opens below the trigger, close to it, when the menu fits there", () => {
    const room = modelMenuRoom({ ...startScreenComposer, menuHeight: 131 });
    expect(room.side).toBe("bottom");
    expect(room.offset).toBe(6);
    expect(room.maxHeight).toBe(494);
  });

  it("uses the estimated height before the menu has rendered", () => {
    const fits = 384 + 6 + 16 + MODEL_MENU_ESTIMATED_HEIGHT;
    expect(
      modelMenuRoom({
        ...startScreenComposer,
        viewportHeight: fits,
        menuHeight: null,
      }).side,
    ).toBe("bottom");
    expect(
      modelMenuRoom({ ...startScreenComposer, viewportHeight: fits - 1 }).side,
    ).toBe("top");
  });

  it("opens above and clears the composer when the menu does not fit below", () => {
    const room = modelMenuRoom({ ...sidebarComposer, menuHeight: 131 });
    expect(room.side).toBe("top");
    expect(room.offset).toBe(78);
    expect(809 - room.offset).toBeLessThanOrEqual(739);
  });

  it("clears the composer when the trigger sits inside a tall composer", () => {
    const room = modelMenuRoom({
      triggerTop: 375,
      triggerBottom: 399,
      composerTop: 268,
      viewportHeight: 500,
    });
    expect(room.side).toBe("top");
    expect(room.offset).toBe(115);
    // The menu may not extend past the composer's top edge: 375 - 115 = 260, above 268.
    expect(375 - room.offset).toBeLessThanOrEqual(268);
  });

  it("keeps the minimum gap when the trigger is already above the composer", () => {
    expect(
      modelMenuRoom({
        triggerTop: 100,
        triggerBottom: 124,
        composerTop: 140,
        viewportHeight: 200,
      }).offset,
    ).toBe(6);
  });

  it("caps an upward menu to the room above the trigger and the window's top padding", () => {
    expect(
      modelMenuRoom({ ...sidebarComposer, triggerTop: 400, composerTop: 300 })
        .maxHeight,
    ).toBe(384);
    expect(
      modelMenuRoom({
        triggerTop: 60,
        triggerBottom: 84,
        composerTop: 20,
        viewportHeight: 120,
      }).maxHeight,
    ).toBe(160);
  });

  it("treats a missing composer root as no clearance, not as a negative offset", () => {
    expect(
      modelMenuRoom({ ...sidebarComposer, composerTop: null }).offset,
    ).toBe(6);
  });
});
