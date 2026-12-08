import { describe, expect, it, vi } from "vitest";

import type { ElementInfo } from "../types";
import {
  DEFAULT_LAYOUT_GUIDE,
  hideLayoutGuideFromFills,
  layoutGuidesPatch,
  readLayoutGuides,
} from "./layout-guide";

const fill = "linear-gradient(#2563eb 0 0)";

function frame(inline: Record<string, string>): ElementInfo {
  return {
    tagName: "div",
    classes: [],
    computedStyles: {},
    inlineStyles: inline,
    boundingRect: { x: 0, y: 0, width: 300, height: 200 },
    isFlexChild: false,
    isFlexContainer: false,
    isGridContainer: false,
    childElementCount: 0,
  } as ElementInfo;
}

const columns = {
  ...DEFAULT_LAYOUT_GUIDE,
  kind: "columns" as const,
  alignment: "center" as const,
  count: 5,
  size: 10,
};

describe("layout guides", () => {
  it("reads back the guides it wrote and keeps the frame's fills below", () => {
    const patch = layoutGuidesPatch(
      frame({ backgroundImage: fill, backgroundSize: "cover" }),
      [DEFAULT_LAYOUT_GUIDE, columns],
    );
    const written = frame(patch);
    expect(readLayoutGuides(written)).toEqual([DEFAULT_LAYOUT_GUIDE, columns]);
    const { backgroundImage, backgroundSize } = patch;
    if (!backgroundImage || !backgroundSize) throw new Error("no guide layers");
    const images = backgroundImage.split(/, (?=repeating|linear)/);
    expect(images).toHaveLength(4);
    expect(images[3]).toBe(fill);
    expect(backgroundSize.split(", ")).toEqual([
      "auto",
      "auto",
      "130px 100%",
      "cover",
    ]);
  });

  it("drops hidden guides from the drawing but keeps their settings", () => {
    const patch = layoutGuidesPatch(frame({ backgroundImage: fill }), [
      { ...columns, visible: false },
    ]);
    expect(patch.backgroundImage).toBe(fill);
    expect(readLayoutGuides(frame(patch))[0]?.visible).toBe(false);
  });

  it("replaces earlier guide layers instead of stacking them", () => {
    const once = layoutGuidesPatch(frame({ backgroundImage: fill }), [columns]);
    const twice = layoutGuidesPatch(frame(once), [columns]);
    expect(twice.backgroundImage).toBe(once.backgroundImage);
  });

  it("hides guide layers from fills and puts them back on writes", () => {
    const patch = layoutGuidesPatch(frame({ backgroundImage: fill }), [
      columns,
    ]);
    const onStylesChange = vi.fn();
    const wrapped = hideLayoutGuideFromFills(
      frame(patch),
      vi.fn(),
      onStylesChange,
    );
    expect(wrapped.element.inlineStyles?.backgroundImage).toBe(fill);
    wrapped.onStylesChange?.({ backgroundImage: "none", color: "red" });
    expect(onStylesChange).toHaveBeenCalledWith(
      {
        backgroundImage: layoutGuidesPatch(frame({}), [columns])
          .backgroundImage,
        color: "red",
      },
      undefined,
    );
  });
});
