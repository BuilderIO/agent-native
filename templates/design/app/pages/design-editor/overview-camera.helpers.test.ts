import { describe, expect, it } from "vitest";

import {
  findScreenFrameAtCanvasPoint,
  getDefaultOverviewCanvasZoom,
  getOverviewCanvasZoom,
  getOverviewDisplayZoom,
  getOverviewZoomScale,
} from "./overview-camera";

describe("DesignEditor overview zoom display", () => {
  it("reports zoom relative to the source screen size, not the overview frame", () => {
    const scale = getOverviewZoomScale({
      frameWidth: 320,
      sourceWidth: 1280,
    });

    expect(getOverviewDisplayZoom(100, scale)).toBe(25);
    expect(getOverviewCanvasZoom(100, scale)).toBe(400);
  });

  it("defaults the overview display zoom to 60%", () => {
    const scale = getOverviewZoomScale({
      frameWidth: 1440,
      sourceWidth: 1024,
    });

    expect(
      getOverviewDisplayZoom(getDefaultOverviewCanvasZoom(scale), scale),
    ).toBe(60);
  });
});

describe("findScreenFrameAtCanvasPoint", () => {
  const frames = [
    { id: "screen-a", geometry: { x: 0, y: 0, width: 100, height: 100 } },
    { id: "screen-b", geometry: { x: 200, y: 200, width: 100, height: 100 } },
  ];

  it("returns the frame containing the point", () => {
    expect(findScreenFrameAtCanvasPoint({ x: 50, y: 50 }, frames)).toEqual(
      frames[0],
    );
    expect(findScreenFrameAtCanvasPoint({ x: 250, y: 250 }, frames)).toEqual(
      frames[1],
    );
  });

  it("returns null when the point lands outside every frame", () => {
    expect(findScreenFrameAtCanvasPoint({ x: 500, y: 500 }, frames)).toBeNull();
  });

  it("treats frame bounds as inclusive at the edges", () => {
    expect(findScreenFrameAtCanvasPoint({ x: 0, y: 0 }, frames)).toEqual(
      frames[0],
    );
    expect(findScreenFrameAtCanvasPoint({ x: 100, y: 100 }, frames)).toEqual(
      frames[0],
    );
  });

  it("excludes a given file id (e.g. the board file) even if the point lands on it", () => {
    expect(
      findScreenFrameAtCanvasPoint({ x: 50, y: 50 }, frames, "screen-a"),
    ).toBeNull();
  });

  it("picks the LAST matching frame when frames overlap (topmost by render order)", () => {
    const overlapping = [
      { id: "back", geometry: { x: 0, y: 0, width: 100, height: 100 } },
      { id: "front", geometry: { x: 0, y: 0, width: 100, height: 100 } },
    ];
    expect(findScreenFrameAtCanvasPoint({ x: 50, y: 50 }, overlapping)).toEqual(
      overlapping[1],
    );
  });
});
