// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignColorPicker } from "./DesignColorPicker";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let originalCaptureDescriptors: Record<string, PropertyDescriptor | undefined>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  originalCaptureDescriptors = Object.fromEntries(
    ["hasPointerCapture", "releasePointerCapture", "setPointerCapture"].map(
      (name) => [
        name,
        Object.getOwnPropertyDescriptor(HTMLElement.prototype, name),
      ],
    ),
  );
  Object.defineProperties(HTMLElement.prototype, {
    hasPointerCapture: {
      configurable: true,
      value: () => true,
    },
    releasePointerCapture: {
      configurable: true,
      value: () => undefined,
    },
    setPointerCapture: {
      configurable: true,
      value: () => undefined,
    },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  for (const [name, descriptor] of Object.entries(originalCaptureDescriptors)) {
    if (descriptor) {
      Object.defineProperty(HTMLElement.prototype, name, descriptor);
    } else {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>)[
        name
      ];
    }
  }
  vi.unstubAllGlobals();
});

function pointerEvent(type: string, x: number) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 7,
    pointerType: "mouse",
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
    clientX: x,
    clientY: 8,
  });
}

// oracle-change: the opacity track is the toolkit ColorSlider; Escape ends a drag without committing, and the drag is several moves rather than one press
describe("DesignColorPicker active opacity gesture cancellation", () => {
  it("cancels a held drag on Escape, suppresses the commit, and allows a later gesture", async () => {
    const onChange = vi.fn();
    const onChangeComplete = vi.fn();
    const onChangeCancel = vi.fn();

    function PickerHarness() {
      const [value, setValue] = useState("#3b82f6");
      return (
        <TooltipProvider>
          <DesignColorPicker
            value={value}
            onChange={(next) => {
              onChange(next);
              setValue(next);
            }}
            onChangeComplete={onChangeComplete}
            onChangeCancel={onChangeCancel}
            trigger={<button type="button">Open picker</button>}
          />
        </TooltipProvider>
      );
    }

    await act(() => root.render(<PickerHarness />));
    const trigger = container.querySelector<HTMLButtonElement>("button");
    if (!trigger) throw new Error("picker trigger not rendered");
    await act(() => trigger.click());
    const thumb = document.querySelector<HTMLInputElement>(
      '.color-slider[data-channel="alpha"] input[type="range"]',
    );
    const slider = thumb?.closest(".color-slider");
    const control = slider?.querySelector(".color-slider-control");
    if (!thumb || !control?.parentElement)
      throw new Error("alpha slider not rendered");
    Object.defineProperty(control.parentElement, "getBoundingClientRect", {
      configurable: true,
      value: () => new DOMRect(0, 0, 116, 16),
    });
    Object.defineProperty(control, "getBoundingClientRect", {
      configurable: true,
      value: () => new DOMRect(0, 0, 116, 16),
    });

    await act(() => control.dispatchEvent(pointerEvent("pointerdown", 50)));
    for (const x of [60, 70, 80])
      await act(() => document.dispatchEvent(pointerEvent("pointermove", x)));
    expect(onChange.mock.calls.length).toBeGreaterThanOrEqual(3);

    await act(() =>
      thumb.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      ),
    );
    expect(onChangeCancel).toHaveBeenCalledTimes(1);

    await act(() => document.dispatchEvent(pointerEvent("pointerup", 80)));
    expect(onChangeComplete).not.toHaveBeenCalled();

    await act(() => control.dispatchEvent(pointerEvent("pointerdown", 40)));
    await act(() => document.dispatchEvent(pointerEvent("pointerup", 40)));
    expect(onChangeComplete).toHaveBeenCalledTimes(1);
  });
});

// oracle-change(templates/design/app/components/design/inspector/DesignColorPicker.gesture.test.ts): the custom pointer-gesture helpers were deleted; ColorArea, ColorSlider and PropertyNumber now own drag handling and their specs cover multi-step drags
// oracle-change(templates/design/app/components/design/inspector/color-picker-controls.test.tsx): the hand-built color controls were replaced by toolkit ColorArea, ColorSlider and PropertyNumber, whose own specs and the DesignColorPicker tests cover them
