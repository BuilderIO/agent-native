import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { afterNextPaint, PAINT_WAIT_LIMIT_MS } from "./after-next-paint";

const frames: FrameRequestCallback[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  frames.length = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("afterNextPaint", () => {
  it("runs just after the next frame, not before it", () => {
    const apply = vi.fn();
    afterNextPaint(apply);

    vi.advanceTimersByTime(0);
    expect(apply).not.toHaveBeenCalled();

    frames.shift()?.(0);
    expect(apply).not.toHaveBeenCalled();
    vi.advanceTimersByTime(0);
    expect(apply).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(PAINT_WAIT_LIMIT_MS);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it("still runs once in a tab that never draws a frame", () => {
    const apply = vi.fn();
    afterNextPaint(apply);

    vi.advanceTimersByTime(PAINT_WAIT_LIMIT_MS);
    expect(apply).toHaveBeenCalledTimes(1);

    frames.shift()?.(0);
    vi.advanceTimersByTime(0);
    expect(apply).toHaveBeenCalledTimes(1);
  });
});
