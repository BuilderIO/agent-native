// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ColorSlider } from "./color-slider.js";

beforeEach(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => true);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const width = this.classList.contains("color-slider-thumb") ? 16 : 200;
      return new DOMRect(0, 0, width, 16);
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ColorSlider", () => {
  it("names the thumb and reads its value in degrees or percent", async () => {
    const { rerender } = render(
      <ColorSlider channel="hue" label="Hue" value={120} />,
    );
    const hue = await screen.findByRole("slider", { name: "Hue" });
    expect(hue.getAttribute("max")).toBe("360");
    expect(hue.getAttribute("aria-valuetext")).toBe("120°");
    rerender(
      <ColorSlider
        channel="alpha"
        label="Opacity"
        value={40}
        color="#336699"
      />,
    );
    const alpha = await screen.findByRole("slider", { name: "Opacity" });
    expect(alpha.getAttribute("max")).toBe("100");
    expect(alpha.getAttribute("aria-valuetext")).toBe("40%");
  });

  it("steps by 1 and by 10 with the arrow and page keys, committing each", async () => {
    const onValueChange = vi.fn();
    render(
      <ColorSlider
        channel="hue"
        label="Hue"
        defaultValue={100}
        onValueChange={onValueChange}
      />,
    );
    const thumb = (await screen.findByRole("slider")) as HTMLInputElement;
    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    fireEvent.keyDown(thumb, { key: "PageUp" });
    const values = onValueChange.mock.calls.map(
      ([value, details]) => `${value}:${details.phase}`,
    );
    expect(values).toContain("101:preview");
    expect(values).toContain("101:commit");
    expect(values).toContain("111:commit");
  });

  it("draws the alpha track over the transparency grid toward its color", () => {
    const { container } = render(
      <ColorSlider
        channel="alpha"
        label="Opacity"
        defaultValue={100}
        color="#336699"
      />,
    );
    const root = container.querySelector<HTMLElement>(".color-slider");
    expect(root?.dataset.channel).toBe("alpha");
    expect(root?.style.getPropertyValue("--color-slider-gradient")).toContain(
      "#336699",
    );
  });

  it("follows a held drag, committing once on release, and Escape cancels it", async () => {
    const calls: string[] = [];
    const onCancel = vi.fn();
    function Harness() {
      const [value, setValue] = React.useState(0);
      return (
        <ColorSlider
          channel="hue"
          label="Hue"
          value={value}
          onCancel={onCancel}
          onValueChange={(next, { phase }) => {
            setValue(next);
            calls.push(`${phase}:${next}`);
          }}
        />
      );
    }
    const { container } = render(<Harness />);
    const thumb = (await screen.findByRole("slider")) as HTMLInputElement;
    const control = container.querySelector(
      ".color-slider-control",
    ) as HTMLElement;
    fireEvent.pointerDown(control, {
      buttons: 1,
      pointerId: 1,
      button: 0,
      clientX: 20,
      clientY: 8,
    });
    for (const x of [40, 60, 80, 100])
      fireEvent.pointerMove(document, {
        buttons: 1,
        pointerId: 1,
        clientX: x,
        clientY: 8,
      });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 100, clientY: 8 });
    expect(
      calls.filter((c) => c.startsWith("preview")).length,
    ).toBeGreaterThanOrEqual(4);
    expect(calls.filter((c) => c.startsWith("commit"))).toHaveLength(1);
    expect(Number(thumb.value)).toBeGreaterThan(100);

    calls.length = 0;
    fireEvent.pointerDown(control, {
      buttons: 1,
      pointerId: 2,
      button: 0,
      clientX: 20,
      clientY: 8,
    });
    fireEvent.keyDown(thumb, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.pointerMove(document, {
      buttons: 1,
      pointerId: 2,
      clientX: 150,
      clientY: 8,
    });
    fireEvent.pointerUp(document, { pointerId: 2, clientX: 150, clientY: 8 });
    expect(calls.filter((c) => c.startsWith("commit"))).toHaveLength(0);
  });

  it("cancels a held drag on undo and keeps the chord from reaching the editor", async () => {
    const onCancel = vi.fn();
    const onWindowKeyDown = vi.fn();
    window.addEventListener("keydown", onWindowKeyDown);
    const { container } = render(
      <ColorSlider channel="hue" label="Hue" value={0} onCancel={onCancel} />,
    );
    const control = container.querySelector(".color-slider-control");
    if (!control) throw new Error("Missing slider control");
    const thumb = await screen.findByRole("slider");
    fireEvent.keyDown(thumb, { key: "z", metaKey: true });
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.pointerDown(control, { buttons: 1, pointerId: 3, button: 0 });
    fireEvent.keyDown(thumb, { key: "z", metaKey: true });
    window.removeEventListener("keydown", onWindowKeyDown);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onWindowKeyDown).toHaveBeenCalledTimes(1);
  });
});
