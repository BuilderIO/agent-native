// @vitest-environment happy-dom

import React, { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DragEndDetail } from "./drag-gesture.js";
import { useDragGesture } from "./use-drag-gesture.js";

describe("useDragGesture", () => {
  let container: HTMLDivElement;
  let root: Root;
  let frames: FrameRequestCallback[];

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      frames.push(cb);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const touch = (el: Element, type: string, x: number) => {
    const t = { identifier: 1, clientX: x, clientY: 50, target: el };
    const list = Object.assign([t], {
      item: (i: number) => (i === 0 ? t : null),
    });
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "changedTouches", { value: list });
    Object.defineProperty(event, "touches", { value: list });
    el.dispatchEvent(event);
  };

  it("tracks the finger without rendering and calls the latest onEnd", () => {
    let renders = 0;
    const ends: string[] = [];

    function Row({ label }: { label: string }) {
      renders += 1;
      const ref = useRef<HTMLDivElement>(null);
      const surface = useRef<HTMLDivElement>(null);
      useDragGesture(ref, {
        target: () => surface.current,
        threshold: 40,
        onEnd: (detail: DragEndDetail) =>
          ends.push(`${label}:${detail.commit}`),
      });
      return (
        <div ref={ref} data-testid="row">
          <div ref={surface} data-testid="surface" />
        </div>
      );
    }

    act(() => root.render(<Row label="a" />));
    act(() => root.render(<Row label="b" />));
    const rendersBeforeDrag = renders;
    const row = container.querySelector("[data-testid=row]");
    const surface = container.querySelector<HTMLElement>(
      "[data-testid=surface]",
    );
    if (!row || !surface) throw new Error("row not rendered");

    act(() => {
      touch(row, "touchstart", 200);
      touch(row, "touchmove", 188);
      touch(row, "touchmove", 120);
      for (const cb of frames.splice(0)) cb(0);
    });
    expect(surface.style.transform).toBe("translate3d(-68px, 0, 0)");
    act(() => touch(row, "touchend", 120));

    expect(renders).toBe(rendersBeforeDrag);
    expect(ends).toEqual(["b:-1"]);
  });
});
