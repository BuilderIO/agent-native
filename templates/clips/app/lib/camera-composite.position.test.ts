// @vitest-environment happy-dom

import { afterEach, expect, it, vi } from "vitest";

import type { Corner } from "../components/recorder/camera-positioner";
import { createCameraCompositeStream } from "./camera-composite";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("draws the countdown corner and follows later moves on the same recording", () => {
  const arc = vi.fn();
  const noop = () => {};
  const context = {
    arc,
    drawImage: noop,
    fillRect: noop,
    save: noop,
    restore: noop,
    beginPath: noop,
    fill: noop,
    clip: noop,
    stroke: noop,
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLMediaElement.prototype, "srcObject", "set").mockImplementation(
    noop,
  );
  const stream = {
    getVideoTracks: () => [
      { getSettings: () => ({ width: 800, height: 500 }) },
    ],
    getTracks: () => [],
  } as unknown as MediaStream;
  vi.spyOn(HTMLCanvasElement.prototype, "captureStream").mockReturnValue(
    stream,
  );
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  let tick: () => void = () => {
    throw new Error("Missing composite frame worker");
  };
  vi.stubGlobal(
    "Worker",
    class {
      set onmessage(draw: () => void) {
        tick = draw;
      }
      postMessage() {}
      terminate() {}
    },
  );

  let corner: Corner = "tr";
  const recording = createCameraCompositeStream({
    displayStream: stream,
    cameraStream: stream,
    bubbleSizeRatio: 0.2,
    getCorner: () => corner,
  });
  try {
    // 100px bubble with the recording's 24px margin, independent of preview size.
    expect(arc.mock.lastCall?.slice(0, 2)).toEqual([726, 74]);
    for (const [next, center] of [
      ["tl", [74, 74]],
      ["br", [726, 426]],
      ["bl", [74, 426]],
    ] as const) {
      corner = next;
      tick();
      expect(arc.mock.lastCall?.slice(0, 2)).toEqual(center);
    }
  } finally {
    recording.cleanup();
  }
});
