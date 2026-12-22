// @vitest-environment happy-dom

/**
 * Backspace and Delete on a gradient pin, driven the way a browser drives them:
 * the pin is clicked with pointer events, and the key goes to whatever holds
 * focus, not to the pin.
 *
 * The pin's pointerdown is cancelled (it starts a drag), and cancelling
 * pointerdown also cancels the browser's focus change. Nothing focused the pin
 * afterwards, so focus stayed on the popover and Backspace never reached the
 * gradient editor. It went on to the editor's delete hotkey, which listens on
 * `window` and takes the press as aimed at the selected canvas layer.
 *
 * The real `useDesignHotkeys` is mounted here as that hotkey.
 */

import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/toolkit/ui/base-ui/tooltip", () => ({
  Tooltip: ({ children }: { children?: unknown }) => children as never,
  TooltipTrigger: ({ children }: { children?: unknown }) => children as never,
  TooltipPopup: () => null,
  TooltipProvider: ({ children }: { children?: unknown }) => children as never,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

import { useDesignHotkeys } from "@/hooks/useDesignHotkeys";
import { must } from "@/lib/design-tool-paste/test-support";

import { DesignColorPicker } from "./DesignColorPicker";

const THREE_STOPS =
  "linear-gradient(90deg, #171717 0%, #00ff00 50%, #0a6bd6 100%)";
const TWO_STOPS = "linear-gradient(90deg, #171717 0%, #0a6bd6 100%)";

function Harness({
  initial,
  onDelete,
  paintType = "linear",
}: {
  initial: string;
  onDelete: () => void;
  paintType?: "linear" | "solid";
}) {
  const [value, setValue] = useState(initial);
  // The editor's delete hotkey: a listener on `window`, as in the editor.
  useDesignHotkeys({ onDelete });
  return (
    <DesignColorPicker
      open
      onOpenChange={() => {}}
      value={value}
      paintType={paintType}
      onChange={setValue}
      onPaintValueChange={setValue}
      trigger={<button type="button">Open</button>}
    />
  );
}

let container: HTMLDivElement;
let root: Root;
let originalRect: typeof HTMLElement.prototype.getBoundingClientRect;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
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
      bottom: 24,
      width: thumb ? 0 : 200,
      height: 24,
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
  vi.unstubAllGlobals();
});

const popover = () =>
  document.querySelector<HTMLElement>(
    '[data-design-chrome-region="right-panel"]',
  )!;
const pins = () =>
  Array.from(popover().querySelectorAll<HTMLElement>(".paint-editor-stop"));
const pinAt = (index: number) => must(pins()[index]);
const stopRows = () => popover().querySelectorAll("[data-stop-row]");

function pointer(type: string, clientX: number) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX,
    pointerId: 1,
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
  });
}

async function settle() {
  await act(async () => {
    // fixed-sleep-ok: Base UI moves focus on a later frame and exposes no signal to await
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

async function clickPin(pin: HTMLElement, clientX: number) {
  await settle();
  await act(async () => {
    pin.dispatchEvent(pointer("pointerdown", clientX));
  });
  await settle();
  await act(async () => {
    pin.dispatchEvent(pointer("pointerup", clientX));
  });
}

/** The key goes to the element that has focus, as it does in a browser. */
async function press(key: string) {
  const target = document.activeElement ?? document.body;
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
  });
  await act(async () => {
    target.dispatchEvent(event);
  });
  await settle();
  return event;
}

function render(
  initial: string,
  onDelete = vi.fn(),
  paintType: "linear" | "solid" = "linear",
) {
  act(() =>
    root.render(
      <Harness initial={initial} onDelete={onDelete} paintType={paintType} />,
    ),
  );
  // Opening the popover puts focus on its content, as onOpenAutoFocus does.
  act(() => popover().focus());
  return onDelete;
}

describe("Backspace and Delete on a gradient pin", () => {
  it("gives a clicked pin the keyboard focus", async () => {
    render(THREE_STOPS);
    const middle = pinAt(1);
    await clickPin(middle, 100);
    expect(middle.contains(document.activeElement)).toBe(true);
  });

  it.each(["Backspace", "Delete"])(
    "%s removes the pin that was clicked, and the canvas layer stays",
    async (key) => {
      const onDelete = render(THREE_STOPS);
      expect(pins()).toHaveLength(3);

      await clickPin(pinAt(1), 100);
      const event = await press(key);

      expect(pins()).toHaveLength(2);
      expect(stopRows()).toHaveLength(2);
      expect(event.defaultPrevented).toBe(true);
      expect(onDelete).not.toHaveBeenCalled();
    },
  );

  it("keeps the last two stops: the press does nothing, and still does not delete the layer", async () => {
    const onDelete = render(TWO_STOPS);
    await clickPin(pinAt(1), 200);
    await press("Backspace");
    expect(pins()).toHaveLength(2);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("removes a pin added by clicking the bar", async () => {
    const onDelete = render(TWO_STOPS);
    const bar = popover().querySelector<HTMLElement>(
      ".paint-editor-gradient",
    )!.parentElement!;
    await settle();
    await act(async () => {
      bar.dispatchEvent(pointer("pointerdown", 100));
      bar.dispatchEvent(pointer("pointerup", 100));
    });
    await settle();
    expect(pins()).toHaveLength(3);

    await press("Backspace");
    expect(pins()).toHaveLength(2);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("keeps focus on a pin after one is removed, so the next press cannot reach the canvas", async () => {
    const onDelete = render(
      "linear-gradient(90deg, #111111 0%, #222222 33%, #333333 66%, #444444 100%)",
    );
    await clickPin(pinAt(1), 33);
    await press("Backspace");
    await press("Backspace");
    expect(pins()).toHaveLength(2);
    // A third press has no stop left to remove and no layer to delete.
    await press("Backspace");
    expect(pins()).toHaveLength(2);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("does nothing from a stop's text field, which edits its own text", async () => {
    const onDelete = render(THREE_STOPS);
    const color = stopRows()[1]!.querySelector<HTMLInputElement>(
      'input[aria-label="editPanel.colorPicker.stopColor"]',
    )!;
    act(() => color.focus());

    const event = await press("Backspace");

    expect(pins()).toHaveLength(3);
    // The field keeps its default: the browser deletes the character.
    expect(event.defaultPrevented).toBe(false);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("does nothing from the hex field, which edits its own text", async () => {
    const onDelete = render("#336699", vi.fn(), "solid");
    const hex = popover().querySelector<HTMLInputElement>(
      'input[aria-label="Hex"]',
    )!;
    act(() => hex.focus());

    const event = await press("Backspace");

    expect(event.defaultPrevented).toBe(false);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("keeps Backspace from the popover itself away from the canvas layer", async () => {
    const onDelete = render("#336699", vi.fn(), "solid");
    // Nothing inside is focused: the key lands on the popover.
    expect(document.activeElement).toBe(popover());
    await press("Backspace");
    await press("Delete");
    expect(onDelete).not.toHaveBeenCalled();
  });
});
