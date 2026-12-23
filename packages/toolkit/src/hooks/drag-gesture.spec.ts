// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createDragGesture,
  createThresholdCrossing,
  createVelocityTracker,
  resolveDragAxisLock,
  resolveDragRelease,
  rubberBand,
  rubberBandClamp,
  type DragEndDetail,
  type DragSide,
} from "./drag-gesture.js";

describe("resolveDragAxisLock", () => {
  it("stays pending inside the slop radius", () => {
    expect(resolveDragAxisLock(6, 5, "x")).toBe("pending");
  });

  it("locks when the gesture axis dominates by the bias", () => {
    expect(resolveDragAxisLock(14, 4, "x")).toBe("locked");
    expect(resolveDragAxisLock(3, -20, "y")).toBe("locked");
  });

  it("rejects diagonal and perpendicular movement so native scroll keeps it", () => {
    expect(resolveDragAxisLock(11, 10, "x")).toBe("rejected");
    expect(resolveDragAxisLock(2, 30, "x")).toBe("rejected");
  });
});

describe("rubberBand", () => {
  it("is identity-free at zero and monotonic, odd, and bounded by the dimension", () => {
    expect(rubberBand(0, 300)).toBe(0);
    const a = rubberBand(50, 300);
    const b = rubberBand(200, 300);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(50);
    expect(b).toBeGreaterThan(a);
    expect(rubberBand(1e7, 300)).toBeLessThan(300);
    expect(rubberBand(-50, 300)).toBeCloseTo(-a);
  });

  it("matches the iOS c=0.55 curve", () => {
    expect(rubberBand(100, 300)).toBeCloseTo(
      (1 - 1 / ((100 * 0.55) / 300 + 1)) * 300,
    );
  });

  it("only damps the part outside the bounds", () => {
    expect(rubberBandClamp(-40, -100, 0, 300)).toBe(-40);
    expect(rubberBandClamp(30, -100, 0, 300)).toBeCloseTo(rubberBand(30, 300));
    expect(rubberBandClamp(-150, -100, 0, 300)).toBeCloseTo(
      -100 + rubberBand(-50, 300),
    );
  });
});

describe("createVelocityTracker", () => {
  it("measures px/ms over the trailing window only", () => {
    const tracker = createVelocityTracker(80);
    tracker.add(0, 0);
    tracker.add(100, 100);
    tracker.add(110, 150);
    tracker.add(150, 170);
    expect(tracker.velocity(170)).toBeCloseTo((150 - 100) / 70);
  });

  it("reports zero when the finger paused before lifting", () => {
    const tracker = createVelocityTracker(80);
    tracker.add(0, 0);
    tracker.add(60, 20);
    expect(tracker.velocity(200)).toBe(0);
  });
});

describe("createThresholdCrossing", () => {
  it("fires once per crossing and holds through jitter inside the hysteresis band", () => {
    const crossing = createThresholdCrossing(80, 8);
    const events: Array<DragSide | null> = [];
    for (const offset of [10, 79, 80, 79, 81, 75, 82, 73, 60, 85]) {
      events.push(crossing.update(offset));
    }
    expect(events.filter((e) => e !== null)).toEqual([1, 0, 1]);
  });

  it("tracks the side and switches directly when crossing through zero", () => {
    const crossing = createThresholdCrossing(80, 8);
    expect(crossing.update(-90)).toBe(-1);
    expect(crossing.update(90)).toBe(1);
    expect(crossing.update(-10)).toBe(0);
  });
});

describe("resolveDragRelease", () => {
  it("commits past the threshold", () => {
    expect(
      resolveDragRelease({ offset: -90, velocity: 0, threshold: 80 }),
    ).toBe(-1);
  });

  it("commits a flick below the threshold", () => {
    expect(
      resolveDragRelease({ offset: -30, velocity: -0.8, threshold: 80 }),
    ).toBe(-1);
  });

  it("ignores a tiny flick and cancels a flick back toward the origin", () => {
    expect(resolveDragRelease({ offset: 8, velocity: 1, threshold: 80 })).toBe(
      0,
    );
    expect(
      resolveDragRelease({ offset: 120, velocity: -0.9, threshold: 80 }),
    ).toBe(0);
  });
});

describe("createDragGesture", () => {
  let element: HTMLDivElement;
  let target: HTMLDivElement;
  let frames: FrameRequestCallback[];
  let clock: number;

  const flushFrames = () => {
    const pending = frames;
    frames = [];
    for (const cb of pending) cb(clock);
  };

  const touch = (type: string, x: number, y: number, id = 1) => {
    const t = { identifier: id, clientX: x, clientY: y, target: element };
    const list = Object.assign([t], {
      item: (i: number) => (i === 0 ? t : null),
    });
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "changedTouches", { value: list });
    Object.defineProperty(event, "touches", {
      value:
        type === "touchend" ? Object.assign([], { item: () => null }) : list,
    });
    element.dispatchEvent(event);
    return event;
  };

  beforeEach(() => {
    frames = [];
    clock = 0;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      frames.push(cb);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    element = document.createElement("div");
    target = document.createElement("div");
    element.appendChild(target);
    document.body.appendChild(element);
  });

  afterEach(() => {
    element.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sets touch-action for the perpendicular pan and restores it on destroy", () => {
    const gesture = createDragGesture(element, { axis: "x" });
    expect(element.style.touchAction).toBe("pan-y");
    gesture.destroy();
    expect(element.style.touchAction).toBe("");
  });

  it("never blocks the native scroll before locking or after rejecting", () => {
    const onMove = vi.fn();
    createDragGesture(element, { target, onMove });
    touch("touchstart", 100, 100);
    expect(touch("touchmove", 104, 103).defaultPrevented).toBe(false);
    expect(touch("touchmove", 106, 130).defaultPrevented).toBe(false);
    expect(touch("touchmove", 160, 130).defaultPrevented).toBe(false);
    flushFrames();
    expect(onMove).not.toHaveBeenCalled();
    expect(target.style.transform).toBe("");
  });

  it("locks on the axis, prevents default, and writes one transform per frame from the lock point", () => {
    const onMove = vi.fn();
    createDragGesture(element, { target, onMove });
    touch("touchstart", 100, 100);
    expect(touch("touchmove", 88, 101).defaultPrevented).toBe(true);
    expect(target.style.transition).toBe("none");
    expect(target.style.willChange).toBe("transform");
    touch("touchmove", 80, 101);
    touch("touchmove", 70, 102);
    expect(onMove).not.toHaveBeenCalled();
    flushFrames();
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(target.style.transform).toBe("translate3d(-18px, 0, 0)");
  });

  it("ignores touches that start in the iOS back-swipe edge zone", () => {
    const onEnd = vi.fn();
    createDragGesture(element, { target, onEnd });
    touch("touchstart", 12, 100);
    expect(touch("touchmove", 120, 100).defaultPrevented).toBe(false);
    touch("touchend", 120, 100);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("commits a fast flick below the distance threshold and swallows the ghost click", () => {
    let detail: DragEndDetail | undefined;
    createDragGesture(element, {
      target,
      threshold: 120,
      onEnd: (d) => {
        detail = d;
      },
    });
    touch("touchstart", 200, 100);
    clock = 10;
    touch("touchmove", 188, 100);
    clock = 30;
    touch("touchmove", 160, 100);
    clock = 40;
    touch("touchend", 160, 100);
    expect(detail?.commit).toBe(-1);
    expect(detail?.cancelled).toBe(false);

    const onClick = vi.fn();
    element.addEventListener("click", onClick);
    element.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    expect(onClick).not.toHaveBeenCalled();
    element.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("rubber-bands past the bounds", () => {
    createDragGesture(element, {
      target,
      bounds: { max: 0 },
      rubberBandDimension: 300,
    });
    touch("touchstart", 100, 100);
    touch("touchmove", 112, 100);
    touch("touchmove", 212, 100);
    flushFrames();
    const px = Number(
      /translate3d\((-?[\d.]+)px/.exec(target.style.transform)?.[1],
    );
    expect(px).toBeCloseTo(rubberBand(100, 300));
  });

  it("fires the threshold callback once per crossing", () => {
    const onThresholdChange = vi.fn();
    createDragGesture(element, { target, threshold: 50, onThresholdChange });
    touch("touchstart", 200, 100);
    touch("touchmove", 188, 100);
    for (const x of [130, 137, 131, 136, 132]) touch("touchmove", x, 100);
    expect(onThresholdChange.mock.calls).toEqual([[-1]]);
    touch("touchmove", 160, 100);
    expect(onThresholdChange.mock.calls).toEqual([[-1], [0]]);
  });

  it("reports touchcancel as cancelled and never commits it", () => {
    const onEnd = vi.fn();
    createDragGesture(element, { target, threshold: 10, onEnd });
    touch("touchstart", 200, 100);
    touch("touchmove", 150, 100);
    touch("touchcancel", 150, 100);
    expect(onEnd).toHaveBeenCalledWith(
      expect.objectContaining({ cancelled: true, commit: 0 }),
    );
  });

  it("settle clears will-change once the transition finishes", async () => {
    const gesture = createDragGesture(element, { target });
    const done = gesture.settle(0);
    expect(target.style.willChange).toBe("transform");
    expect(target.style.transition).toContain("cubic-bezier(0.22, 1, 0.36, 1)");
    const end = new Event("transitionend");
    Object.defineProperty(end, "propertyName", { value: "transform" });
    target.dispatchEvent(end);
    await done;
    expect(target.style.willChange).toBe("");
    expect(target.style.transition).toBe("");
  });
});
