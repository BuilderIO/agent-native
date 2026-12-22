import { expect, it } from "vitest";

import { createLayerMarqueeIndex } from "./layer-marquee-index";
import type { CanvasLayerMarqueeCandidate, FrameGeometry } from "./types";

function layer(
  sourceId: string,
  geometry: FrameGeometry,
): CanvasLayerMarqueeCandidate {
  return {
    screenId: "screen",
    info: {
      tagName: "div",
      sourceId,
      classes: [],
      computedStyles: {},
      boundingRect: geometry,
      isFlexChild: false,
      isFlexContainer: false,
    },
    geometry,
    frameGeometry: geometry,
  };
}

it("finds a rotated protrusion and emits each overlapping layer in collection order", () => {
  const index = createLayerMarqueeIndex();
  const large = layer("large", { x: -320, y: -280, width: 1_200, height: 900 });
  const far = layer("far", { x: -5_000, y: 0, width: 1_200, height: 900 });
  const rotated = layer("rotated", {
    x: 120,
    y: 120,
    width: 60,
    height: 10,
    rotation: 90,
  });
  index.add([large, far]);
  index.add([rotated]);

  expect(index.query({ x: 148, y: 98, width: 4, height: 10 })).toEqual([
    large,
    rotated,
  ]);
  expect(index.query({ x: 126, y: 120, width: 32, height: 32 })).toEqual([
    large,
    rotated,
  ]);
});
