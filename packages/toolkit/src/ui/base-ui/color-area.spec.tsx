// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ColorArea } from "./color-area.js";

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 200, 100),
  );
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    callback(0);
    return 1;
  });
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ColorArea", () => {
  it("is one slider with a text value for both axes", () => {
    render(<ColorArea hue={200} value={{ saturation: 40, brightness: 70 }} />);
    const area = screen.getByRole("slider", { name: "Color area" });
    expect(area.getAttribute("aria-valuetext")).toBe(
      "Saturation 40%, Brightness 70%",
    );
    expect(area.getAttribute("tabindex")).toBe("0");
  });

  it("moves with the arrow, page and edge keys and commits each press", () => {
    const onValueChange = vi.fn();
    function Harness() {
      const [value, setValue] = React.useState({
        saturation: 50,
        brightness: 50,
      });
      return (
        <ColorArea
          hue={0}
          value={value}
          onValueChange={(next, details) => {
            setValue(next);
            onValueChange(next, details);
          }}
        />
      );
    }
    render(<Harness />);
    const area = screen.getByRole("slider");
    fireEvent.keyDown(area, { key: "ArrowRight" });
    fireEvent.keyDown(area, { key: "ArrowUp", shiftKey: true });
    fireEvent.keyDown(area, { key: "PageDown" });
    fireEvent.keyDown(area, { key: "Home" });
    expect(onValueChange.mock.calls).toEqual([
      [{ saturation: 51, brightness: 50 }, { phase: "commit" }],
      [{ saturation: 51, brightness: 60 }, { phase: "commit" }],
      [{ saturation: 51, brightness: 50 }, { phase: "commit" }],
      [{ saturation: 0, brightness: 50 }, { phase: "commit" }],
    ]);
  });

  it("clamps at the edges", () => {
    const onValueChange = vi.fn();
    render(
      <ColorArea
        hue={0}
        value={{ saturation: 100, brightness: 0 }}
        onValueChange={onValueChange}
      />,
    );
    const area = screen.getByRole("slider");
    fireEvent.keyDown(area, { key: "ArrowRight" });
    fireEvent.keyDown(area, { key: "ArrowDown" });
    expect(onValueChange).toHaveBeenNthCalledWith(
      1,
      { saturation: 100, brightness: 0 },
      { phase: "commit" },
    );
    expect(onValueChange).toHaveBeenNthCalledWith(
      2,
      { saturation: 100, brightness: 0 },
      { phase: "commit" },
    );
  });

  it("previews while the pointer drags with capture and commits where it lifts", () => {
    const onValueChange = vi.fn();
    render(<ColorArea hue={0} onValueChange={onValueChange} />);
    const area = screen.getByRole("slider");
    fireEvent.pointerDown(area, {
      pointerId: 1,
      button: 0,
      clientX: 50,
      clientY: 25,
    });
    expect(area.setPointerCapture).toHaveBeenCalledWith(1);
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 100, clientY: 50 });
    fireEvent.pointerUp(area, { pointerId: 1, clientX: 200, clientY: 0 });
    expect(onValueChange.mock.calls).toEqual([
      [{ saturation: 25, brightness: 75 }, { phase: "preview" }],
      [{ saturation: 50, brightness: 50 }, { phase: "preview" }],
      [{ saturation: 100, brightness: 100 }, { phase: "commit" }],
    ]);
  });

  it("batches pointer moves to one preview per frame", () => {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    const onValueChange = vi.fn();
    render(<ColorArea hue={0} onValueChange={onValueChange} />);
    const area = screen.getByRole("slider");
    fireEvent.pointerDown(area, {
      pointerId: 1,
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    onValueChange.mockClear();
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 20, clientY: 0 });
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 40, clientY: 0 });
    expect(frames).toHaveLength(1);
    frames[0]?.(0);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0]?.[0]).toEqual({
      saturation: 20,
      brightness: 100,
    });
  });

  it("ignores input while disabled", () => {
    const onValueChange = vi.fn();
    render(<ColorArea hue={0} disabled onValueChange={onValueChange} />);
    const area = screen.getByRole("slider");
    fireEvent.keyDown(area, { key: "ArrowRight" });
    fireEvent.pointerDown(area, {
      pointerId: 1,
      button: 0,
      clientX: 5,
      clientY: 5,
    });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("follows a held drag: every move previews the controlled value and release commits once", () => {
    const calls: Array<[string, number]> = [];
    function Harness() {
      const [value, setValue] = React.useState({
        saturation: 0,
        brightness: 0,
      });
      return (
        <ColorArea
          hue={0}
          value={value}
          onValueChange={(next, { phase }) => {
            setValue(next);
            calls.push([phase, next.saturation]);
          }}
        />
      );
    }
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    const frame = () => act(() => frames.splice(0).forEach((run) => run(0)));
    render(<Harness />);
    const area = screen.getByRole("slider");
    fireEvent.pointerDown(area, {
      pointerId: 1,
      button: 0,
      clientX: 0,
      clientY: 100,
    });
    for (let x = 20; x <= 120; x += 20) {
      fireEvent.pointerMove(area, { pointerId: 1, clientX: x, clientY: 50 });
      frame();
    }
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 900, clientY: -300 });
    frame();
    expect(area.getAttribute("aria-valuenow")).toBe("100");
    fireEvent.pointerUp(area, { pointerId: 1, clientX: 900, clientY: -300 });
    expect(
      calls.filter(([phase]) => phase === "preview").length,
    ).toBeGreaterThanOrEqual(6);
    expect(calls.filter(([phase]) => phase === "commit")).toEqual([
      ["commit", 100],
    ]);
    expect(calls.map(([, s]) => s).slice(1, 7)).toEqual([
      10, 20, 30, 40, 50, 60,
    ]);
  });

  it("cancels a drag on Escape without committing and ignores the rest of it", () => {
    const onValueChange = vi.fn();
    const onCancel = vi.fn();
    const keyboard = vi.fn();
    render(
      <div onKeyDown={keyboard}>
        <ColorArea
          hue={0}
          defaultValue={{ saturation: 30, brightness: 30 }}
          onValueChange={onValueChange}
          onCancel={onCancel}
        />
      </div>,
    );
    const area = screen.getByRole("slider");
    fireEvent.pointerDown(area, {
      pointerId: 1,
      button: 0,
      clientX: 100,
      clientY: 0,
    });
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 150, clientY: 0 });
    fireEvent.keyDown(area, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(keyboard).not.toHaveBeenCalled();
    expect(area.getAttribute("aria-valuenow")).toBe("30");
    onValueChange.mockClear();
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 180, clientY: 0 });
    fireEvent.pointerUp(area, { pointerId: 1, clientX: 180, clientY: 0 });
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
