// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

import type { ElementInfo } from "../types";
import { ImageElementFill } from "./image-element-fill";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let originalRect: typeof HTMLElement.prototype.getBoundingClientRect;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  originalRect = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 200,
      bottom: 16,
      width: 200,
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

const imageElement = {
  tagName: "img",
  id: "hero",
  classes: [],
  sourceId: "img-1",
  selector: "#hero",
  imageSource: "https://cdn.example.test/hero.png",
  computedStyles: {
    objectFit: "cover",
    filter: "contrast(1.05)",
  },
} as unknown as ElementInfo;

describe("ImageElementFill adjustment sliders", () => {
  it("commits an adjustment slider change once", () => {
    const onStyleChange = vi.fn();
    act(() => {
      root.render(
        <ImageElementFill
          element={imageElement}
          onStyleChange={onStyleChange}
        />,
      );
    });

    const trigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.labels.imageAdjustments"]',
    );
    expect(trigger).not.toBeNull();
    if (!trigger) throw new Error("Missing image adjustments trigger");
    act(() => {
      trigger.click();
    });

    const thumb = document.body.querySelector<HTMLElement>(
      'input[type="range"][aria-label="editPanel.labels.imageContrast"]',
    );
    expect(thumb).not.toBeNull();
    if (!thumb) throw new Error("Missing contrast slider thumb");
    // oracle-change: the image adjustment slider is a Base UI range input without decorative spans or pointer capture
    thumb.focus();
    const input = thumb.querySelector<HTMLInputElement>("input") ?? thumb;
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    const commitCalls = onStyleChange.mock.calls.filter(
      ([, , opts]) => opts?.phase === "commit",
    );
    expect(commitCalls).toHaveLength(1);
  });
});

describe("ImageElementFill opacity field", () => {
  function typeIntoOpacity(input: HTMLInputElement, value: string) {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    if (!setValue) throw new Error("Missing HTMLInputElement value setter");
    act(() => {
      input.focus();
      setValue.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function pressKey(input: HTMLInputElement, key: string) {
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    });
  }

  it("Escape reverts a typed opacity without committing it", () => {
    const onStyleChange = vi.fn();
    act(() => {
      root.render(
        <ImageElementFill
          element={imageElement}
          onStyleChange={onStyleChange}
        />,
      );
    });
    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="editPanel.labels.opacity"]',
    );
    expect(input).not.toBeNull();
    if (!input) throw new Error("Missing opacity field");

    typeIntoOpacity(input, "50");
    pressKey(input, "Escape");

    expect(onStyleChange).not.toHaveBeenCalled();
    expect(
      container.querySelector<HTMLInputElement>(
        'input[aria-label="editPanel.labels.opacity"]',
      )?.value,
    ).toBe("100%");
  });

  it("Enter commits a typed opacity", () => {
    const onStyleChange = vi.fn();
    act(() => {
      root.render(
        <ImageElementFill
          element={imageElement}
          onStyleChange={onStyleChange}
        />,
      );
    });
    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="editPanel.labels.opacity"]',
    );
    if (!input) throw new Error("Missing opacity field");

    typeIntoOpacity(input, "50");
    pressKey(input, "Enter");

    expect(onStyleChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ phase: "commit" }),
    );
  });
});
