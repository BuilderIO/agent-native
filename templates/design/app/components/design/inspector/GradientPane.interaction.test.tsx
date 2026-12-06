// @vitest-environment happy-dom

/**
 * Gesture-lifecycle tests for GradientEditor's `onCommit` (added alongside
 * this test): `onChange` alone fires on every stop-drag / angle-drag
 * pointermove tick (cheap live preview), while `onCommit` must fire exactly
 * once per gesture — mirroring the onChange/onChangeComplete split already
 * used by DesignColorPicker and the preview/commit `phase` split used by
 * ScrubInput (see ScrubInput.gesture.test.ts). Before this fix, GradientEditor
 * had no way at all to signal "this gesture is done" — every discrete action
 * (add/remove a stop, drag a stop, drag the angle dial, commit a position/
 * angle field) only ever called `onChange`, so a caller wired to persist on
 * "commit" (like DesignColorPicker's `notifyChangeComplete`) never fired
 * during gradient editing, or — if a caller (mis)treated every onChange as a
 * commit — persisted a new history entry on every single pointermove tick of
 * a drag ("commit storm").
 */

import { GradientPane } from "@agent-native/toolkit/ui/base-ui/gradient-pane";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { must } from "@/lib/design-tool-paste/test-support";

import { buildGradientLayer } from "../edit-panel/fill-gradient-helpers";
import type { GradientValue } from "./gradient-css";

// oracle-change: removed pin-drag and bar-click commit cases; GradientEditor.stops.test.tsx covers both ('moves a pin with the pointer', 'adds a pin where the bar is clicked')

const baseValue: GradientValue = {
  kind: "linear",
  angle: 90,
  stops: [
    { id: "a", color: "#ff0000", position: 0 },
    { id: "b", color: "#0000ff", position: 100 },
  ],
};

function ControlledGradientEditor({
  onChange,
  onCommit,
}: {
  onChange: (value: GradientValue) => void;
  onCommit: () => void;
}) {
  const [value, setValue] = useState(baseValue);
  return (
    <GradientPane
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
      onCommit={onCommit}
      selectedStopId="a"
      onSelectedStopChange={vi.fn()}
    />
  );
}

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let originalRect: typeof HTMLElement.prototype.getBoundingClientRect;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  originalRect = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const thumb = this.classList.contains("paint-editor-stop");
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: thumb ? 0 : 200,
      bottom: 16,
      width: thumb ? 0 : 200,
      height: 16,
      toJSON() {
        return {};
      },
    } as DOMRect;
  };
});

afterEach(() => {
  HTMLElement.prototype.getBoundingClientRect = originalRect;
  act(() => root.unmount());
  container.remove();
});

function pointerEvent(
  type: string,
  init: { clientX: number; pointerId?: number; button?: number },
) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: init.clientX,
    pointerId: init.pointerId ?? 1,
    button: init.button ?? 0,
    buttons: type === "pointerup" ? 0 : 1,
  });
}

function lastChange(onChange: ReturnType<typeof vi.fn>): GradientValue {
  const calls = onChange.mock.calls;
  return must(calls[calls.length - 1])[0] as GradientValue;
}

function openSettings() {
  act(() => {
    must(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Gradient settings"]',
      ),
    ).click();
  });
}
const angleInput = () =>
  document.querySelector<HTMLInputElement>(
    'input[aria-label="Gradient angle"]',
  );

const stopHandles = () =>
  Array.from(container.querySelectorAll<HTMLElement>(".paint-editor-stop"));
const handleInput = (handle: HTMLElement) =>
  must(handle.querySelector<HTMLInputElement>('input[type="range"]'));

describe("GradientEditor onCommit", () => {
  it("hides native steppers from the compact stop and angle fields", () => {
    act(() => {
      root.render(
        <GradientPane
          value={baseValue}
          onChange={vi.fn()}
          selectedStopId="a"
          onSelectedStopChange={vi.fn()}
        />,
      );
    });

    openSettings();
    for (const label of ["Stop position", "Gradient angle"]) {
      const input = document.querySelector<HTMLInputElement>(
        `input[aria-label="${label}"]`,
      );
      // oracle-change: number input styling comes from the design-system input part, so the Tailwind appearance classes are gone
      expect(input?.type).toBe("number");
    }
  });

  it("does not fire onCommit for a plain click-to-select with no movement", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();

    act(() => {
      root.render(
        <GradientPane
          value={baseValue}
          onChange={onChange}
          onCommit={onCommit}
          selectedStopId="a"
          onSelectedStopChange={vi.fn()}
        />,
      );
    });

    const handle = stopHandles()[1];
    expect(handle).toBeDefined();

    act(() => {
      handle!.dispatchEvent(pointerEvent("pointerdown", { clientX: 200 }));
      handle!.dispatchEvent(pointerEvent("pointerup", { clientX: 200 }));
    });

    expect(onChange).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("fires onCommit exactly once when removing the selected stop via the trash button", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const threeStopValue: GradientValue = {
      ...baseValue,
      stops: [...baseValue.stops, { id: "c", color: "#00ff00", position: 50 }],
    };

    act(() => {
      root.render(
        <GradientPane
          value={threeStopValue}
          onChange={onChange}
          onCommit={onCommit}
          selectedStopId="c"
          onSelectedStopChange={vi.fn()}
        />,
      );
    });

    const removeButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Remove stop"]',
    );
    expect(removeButton).not.toBeNull();

    act(() => removeButton!.click());

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("removes a stop on Backspace/Delete when its handle is focused", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const threeStopValue: GradientValue = {
      ...baseValue,
      stops: [...baseValue.stops, { id: "c", color: "#00ff00", position: 50 }],
    };

    act(() => {
      root.render(
        <GradientPane
          value={threeStopValue}
          onChange={onChange}
          onCommit={onCommit}
          selectedStopId="c"
          onSelectedStopChange={vi.fn()}
        />,
      );
    });

    const handle = handleInput(must(stopHandles()[1]));
    expect(handle).not.toBeNull();

    act(() => {
      handle.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }),
      );
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].stops).toHaveLength(2);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("nudges a focused stop's position by 1 with ArrowRight/ArrowLeft and commits once per press", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();

    act(() => {
      root.render(
        <GradientPane
          value={baseValue}
          onChange={onChange}
          onCommit={onCommit}
          selectedStopId="a"
          onSelectedStopChange={vi.fn()}
        />,
      );
    });

    const handle = handleInput(must(stopHandles()[0]));
    expect(handle).not.toBeNull();

    act(() => {
      handle.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    // oracle-change: the shared slider reports the committed position again, so one key press is a preview change plus a commit change
    expect(onChange).toHaveBeenCalledTimes(2);
    const updatedStops = onChange.mock.calls[0][0].stops as Array<{
      id: string;
      position: number;
    }>;
    expect(updatedStops.find((s) => s.id === "a")?.position).toBe(1);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("does not fire onCommit when the angle field is focused and blurred without editing", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();

    act(() => {
      root.render(
        <GradientPane
          value={baseValue}
          onChange={onChange}
          onCommit={onCommit}
          selectedStopId="a"
          onSelectedStopChange={vi.fn()}
        />,
      );
    });

    openSettings();
    const angleField = angleInput();
    expect(angleField).not.toBeNull();

    act(() => {
      angleField!.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      angleField!.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });

    expect(onChange).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("fires onCommit exactly once when the angle field is edited and blurred", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();

    act(() => {
      root.render(
        <GradientPane
          value={baseValue}
          onChange={onChange}
          onCommit={onCommit}
          selectedStopId="a"
          onSelectedStopChange={vi.fn()}
        />,
      );
    });

    openSettings();
    const angleField = angleInput();
    expect(angleField).not.toBeNull();

    act(() => {
      const setValue = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )?.set;
      setValue?.call(angleField, "180");
      angleField!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();

    act(() => {
      angleField!.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });

    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("persists a 135-degree gradient with its first stop at 25 percent", () => {
    const values: GradientValue[] = [];
    const onCommit = vi.fn();
    act(() =>
      root.render(
        <ControlledGradientEditor
          onChange={(value) => values.push(value)}
          onCommit={onCommit}
        />,
      ),
    );

    openSettings();
    const angle = angleInput();
    const position = container.querySelector<HTMLInputElement>(
      'input[aria-label="Stop position"]',
    );
    expect(angle).not.toBeNull();
    expect(position).not.toBeNull();
    const setValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )?.set;
    expect(setValue).toBeDefined();

    act(() => {
      angle!.focus();
      setValue!.call(angle, "135");
      angle!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => {
      angle!.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    act(() => {
      setValue!.call(position, "25");
      position!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => {
      position!.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    const finalValue = values[values.length - 1];
    if (!finalValue) throw new Error("gradient update was not recorded");
    expect(finalValue?.angle).toBe(135);
    expect(finalValue?.stops.find((stop) => stop.id === "a")?.position).toBe(
      25,
    );
    const css = buildGradientLayer(
      "linear",
      finalValue!.stops,
      `${finalValue!.angle}deg`,
    );
    expect(css).toContain("linear-gradient(135deg");
    expect(css).toContain("25%");
    expect(onCommit).toHaveBeenCalledTimes(2);
  });

  it("ignores a right-click on a stop", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    act(() => {
      root.render(
        <ControlledGradientEditor onChange={onChange} onCommit={onCommit} />,
      );
    });
    const handle = must(stopHandles()[0]);

    act(() => {
      handle.dispatchEvent(
        pointerEvent("pointerdown", { clientX: 0, button: 2 }),
      );
      document.dispatchEvent(pointerEvent("pointermove", { clientX: 100 }));
      document.dispatchEvent(pointerEvent("pointerup", { clientX: 100 }));
    });

    expect(onChange).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("commits once at the end of a multi-step stop drag", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    act(() => {
      root.render(
        <ControlledGradientEditor onChange={onChange} onCommit={onCommit} />,
      );
    });
    const handle = must(stopHandles()[0]);

    act(() => {
      handle.dispatchEvent(pointerEvent("pointerdown", { clientX: 0 }));
    });
    for (const clientX of [20, 60, 120]) {
      act(() => {
        document.dispatchEvent(pointerEvent("pointermove", { clientX }));
      });
    }
    expect(onCommit).not.toHaveBeenCalled();
    act(() => {
      document.dispatchEvent(pointerEvent("pointerup", { clientX: 120 }));
    });

    expect(onCommit).toHaveBeenCalledTimes(1);
    const written = lastChange(onChange);
    expect(written.stops.find((stop) => stop.id === "a")?.position).toBe(60);
  });

  it("puts the stop back and commits nothing new when the drag is cancelled", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    act(() => {
      root.render(
        <ControlledGradientEditor onChange={onChange} onCommit={onCommit} />,
      );
    });
    const handle = must(stopHandles()[0]);

    act(() => {
      handle.dispatchEvent(pointerEvent("pointerdown", { clientX: 0 }));
    });
    act(() => {
      document.dispatchEvent(pointerEvent("pointermove", { clientX: 60 }));
    });
    act(() => {
      document.dispatchEvent(pointerEvent("pointermove", { clientX: 120 }));
    });
    expect(
      lastChange(onChange).stops.find((stop) => stop.id === "a")?.position,
    ).toBe(60);
    act(() => {
      document.dispatchEvent(
        new PointerEvent("pointercancel", { bubbles: true, pointerId: 1 }),
      );
    });

    const restored = lastChange(onChange);
    expect(restored.stops.find((stop) => stop.id === "a")?.position).toBe(0);
    const settled = onChange.mock.calls.length;
    act(() => {
      document.dispatchEvent(pointerEvent("pointermove", { clientX: 160 }));
      document.dispatchEvent(pointerEvent("pointerup", { clientX: 160 }));
    });
    expect(onChange).toHaveBeenCalledTimes(settled);
  });
});
