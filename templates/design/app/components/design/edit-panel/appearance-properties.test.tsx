// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { applyRelativeExpressionToStyleValue } from "@/pages/design-editor/editor-state";

import type { ElementInfo } from "../types";
import {
  AppearanceProperties,
  cornerRadiusChangeMeta,
  opacityChangeMeta,
  resolveBlendMenuSelection,
} from "./appearance-properties";
import type { StylesChangeHandler } from "./style-change-types";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function element(computedStyles: Record<string, string>): ElementInfo {
  return {
    tagName: "H1",
    selector: "h1",
    classes: [],
    computedStyles: { opacity: "1", borderRadius: "0px", ...computedStyles },
    boundingRect: { x: 0, y: 0, width: 200, height: 100 },
    isFlexChild: false,
    isFlexContainer: false,
  };
}

describe("relative edits on a Mixed selection", () => {
  const apply = (
    current: string,
    meta: ReturnType<typeof opacityChangeMeta>,
  ) => {
    const expression = meta?.relativeExpression;
    if (!expression) throw new Error("expected a relative expression");
    return applyRelativeExpressionToStyleValue(current, expression);
  };

  it("nudges each layer's opacity by percent points, clamped to 0–1", () => {
    const nudge = opacityChangeMeta({
      source: "keyboard",
      phase: "commit",
      relativeDelta: 1,
    });
    expect(nudge?.relativeDelta).toBeUndefined();
    expect(apply("0.9", nudge)).toBe("0.91");
    expect(apply("0.995", nudge)).toBe("1");

    const typed = opacityChangeMeta({
      source: "commit",
      phase: "commit",
      relativeExpression: { expression: "Mixed-10", unit: "%", max: 100 },
    });
    expect(apply("0.5", typed)).toBe("0.4");
    expect(apply("0.05", typed)).toBe("0");
  });

  it("nudges each corner longhand, never below zero", () => {
    const nudge = cornerRadiusChangeMeta({
      source: "keyboard",
      phase: "commit",
      relativeDelta: -10,
    });
    expect(nudge?.relativeDeltaProperties).toEqual([
      "borderTopLeftRadius",
      "borderTopRightRadius",
      "borderBottomRightRadius",
      "borderBottomLeftRadius",
    ]);
    expect(apply("16px", nudge)).toBe("6px");
    expect(apply("8px", nudge)).toBe("0px");
    expect(apply("50%", nudge)).toBe("40%");
  });
});

describe("resolveBlendMenuSelection", () => {
  it("separates pass-through, an explicit Normal, a real mode, and mixed", () => {
    expect(resolveBlendMenuSelection({ mixBlendMode: "normal" })).toBe(
      "pass-through",
    );
    expect(
      resolveBlendMenuSelection({
        mixBlendMode: "normal",
        isolation: "isolate",
      }),
    ).toBe("normal");
    expect(resolveBlendMenuSelection({ mixBlendMode: "difference" })).toBe(
      "difference",
    );
    expect(resolveBlendMenuSelection({ mixBlendMode: "Mixed" })).toBe("Mixed");
  });
});

describe("Appearance blend mode row", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function render(
    computedStyles: Record<string, string>,
    onStyleChange = vi.fn(),
  ) {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <AppearanceProperties
            element={element(computedStyles)}
            onStyleChange={onStyleChange}
            hidden={false}
          />
        </TooltipProvider>,
      );
    });
    return onStyleChange;
  }

  const buttonLabels = () =>
    [...container.querySelectorAll("button")].map(
      (button) => button.getAttribute("aria-label") ?? "",
    );

  it("names the active blend mode instead of hiding it behind the droplet", async () => {
    await render({ mixBlendMode: "difference" });
    expect(container.textContent).toContain("Difference");
    expect(buttonLabels()).toContain("Blend mode: Difference");
    expect(buttonLabels()).toContain("Remove blend mode");
  });

  it("shows no blend row while the layer passes through", async () => {
    await render({ mixBlendMode: "normal", isolation: "auto" });
    expect(container.textContent).not.toContain("Difference");
    expect(buttonLabels()).not.toContain("Remove blend mode");
    expect(buttonLabels()).toContain("Blend mode");
  });

  it("removes the blend mode back to pass-through", async () => {
    const onStyleChange = await render({ mixBlendMode: "difference" });
    const remove = [...container.querySelectorAll("button")].find(
      (button) => button.getAttribute("aria-label") === "Remove blend mode",
    );
    expect(remove).toBeDefined();
    await act(async () => remove!.click());
    expect(onStyleChange).toHaveBeenCalledWith("mixBlendMode", "normal");
    expect(onStyleChange).toHaveBeenCalledWith("isolation", "auto");
  });
});

describe("Appearance clip content", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function render(
    primitiveKind: string | undefined,
    computedStyles: Record<string, string>,
    onStyleChange = vi.fn(),
  ) {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <AppearanceProperties
            element={{
              ...element(computedStyles),
              ...(primitiveKind ? { primitiveKind } : {}),
            }}
            onStyleChange={onStyleChange}
            hidden={false}
          />
        </TooltipProvider>,
      );
    });
    return onStyleChange;
  }

  const toggle = () =>
    container.querySelector<HTMLElement>('button[aria-label="Clip content"]');

  it("offers Clip content on a frame and writes overflow", async () => {
    const onStyleChange = await render("frame", { overflow: "visible" });
    expect(toggle()?.getAttribute("aria-pressed")).toBe("false");
    await act(async () => toggle()?.click());
    expect(onStyleChange).toHaveBeenCalledWith("overflow", "hidden");
  });

  it("shows a Mixed clip state instead of a plausible default", async () => {
    const onStyleChange = await render("frame", { overflow: "Mixed" });
    expect(toggle()?.getAttribute("aria-pressed")).toBe("mixed");
    await act(async () => toggle()?.click());
    expect(onStyleChange).toHaveBeenCalledExactlyOnceWith("overflow", "hidden");
  });

  it("does not offer Clip content on a shape or text", async () => {
    await render("rectangle", {});
    expect(toggle()).toBeNull();
    await render(undefined, {});
    expect(toggle()).toBeNull();
  });
});

describe("Appearance corner radius on boxless text", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function render(
    cornerRadiusHidden: boolean,
    styles: Record<string, string> = { borderRadius: "500px" },
    onStyleChange = vi.fn(),
    onStylesChange?: StylesChangeHandler,
  ) {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <AppearanceProperties
            element={element(styles)}
            onStyleChange={onStyleChange}
            onStylesChange={onStylesChange}
            hidden={false}
            showCornerRadius={!cornerRadiusHidden}
          />
        </TooltipProvider>,
      );
    });
    return onStyleChange;
  }

  const radiusInput = () =>
    container.querySelector<HTMLInputElement>(
      'input[aria-label="Corner radius"]',
    );
  const cornersToggle = () =>
    [...container.querySelectorAll("button")].find(
      (button) => button.getAttribute("aria-label") === "Independent corners",
    );

  // oracle-change: a layer without a box keeps the radius field in the grid, disabled, as the design shows
  it("disables the radius field and corner toggle for layers without a box", async () => {
    await render(true);
    expect(radiusInput()?.disabled).toBe(true);
    expect(cornersToggle()?.disabled).toBe(true);
  });

  it("keeps the radius editable for layers with a box", async () => {
    await render(false);
    expect(radiusInput()?.disabled).toBe(false);
    expect(cornersToggle()?.disabled).toBe(false);
  });

  it("shows a bare pixel radius, including zero", async () => {
    await render(false, { borderRadius: "0px" });
    expect(radiusInput()?.value).toBe("0");
  });

  it("preserves percent radius when a typed value is committed", async () => {
    const onStyleChange = await render(false, { borderRadius: "50%" });
    const input = radiusInput();
    expect(input?.value).toBe("50%");
    await act(async () => {
      input!.focus();
      const setValue = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )?.set;
      setValue?.call(input, "25");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
      input!.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(onStyleChange).toHaveBeenCalledWith(
      "borderRadius",
      "25%",
      expect.objectContaining({ phase: "commit" }),
    );
  });

  it("keeps differing corners through the toggle and nudges each one", async () => {
    const onStylesChange = vi.fn();
    const onStyleChange = await render(
      false,
      {
        borderRadius: "4px 12px 20px 28px",
        borderTopLeftRadius: "4px",
        borderTopRightRadius: "12px",
        borderBottomRightRadius: "20px",
        borderBottomLeftRadius: "28px",
      },
      vi.fn(),
      onStylesChange,
    );
    const input = radiusInput();
    const toggle = cornersToggle();
    if (!input || !toggle) throw new Error("missing corner radius controls");
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("Mixed");
    await act(async () => toggle.click());
    expect(onStyleChange).not.toHaveBeenCalled();
    expect(onStylesChange).not.toHaveBeenCalled();

    await act(async () => {
      input.focus();
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowUp",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(onStylesChange).toHaveBeenCalledWith(
      {
        borderTopLeftRadius: "5px",
        borderTopRightRadius: "13px",
        borderBottomRightRadius: "21px",
        borderBottomLeftRadius: "29px",
      },
      { phase: "commit" },
    );
  });

  it("keeps each independent corner's CSS unit", async () => {
    const onStyleChange = await render(false, {
      borderRadius: "0px",
      borderTopLeftRadius: "50%",
      borderTopRightRadius: "20px",
      borderBottomRightRadius: "10px",
      borderBottomLeftRadius: "10px",
    });
    const topLeft = container.querySelector<HTMLInputElement>(
      'input[aria-label="Top left"]',
    );
    const topRight = container.querySelector<HTMLInputElement>(
      'input[aria-label="Top right"]',
    );
    expect(topLeft?.value).toBe("50%");
    expect(topRight?.value).toBe("20");
    await act(async () => {
      topLeft!.focus();
      const setValue = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )?.set;
      setValue?.call(topLeft, "30");
      topLeft!.dispatchEvent(new Event("input", { bubbles: true }));
      topLeft!.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(onStyleChange).toHaveBeenCalledWith(
      "borderTopLeftRadius",
      "30%",
      expect.objectContaining({ phase: "commit" }),
    );
  });
});

describe("Appearance corner radius token binding", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it("reads a radius token bound on all four corners without a shorthand", async () => {
    const corner = "var(--radius-md)";
    await act(async () => {
      root.render(
        <TooltipProvider>
          <AppearanceProperties
            element={{
              ...element({
                borderRadius: "6px",
                borderTopLeftRadius: "6px",
                borderTopRightRadius: "6px",
                borderBottomRightRadius: "6px",
                borderBottomLeftRadius: "6px",
              }),
              inlineStyles: {
                borderTopLeftRadius: corner,
                borderTopRightRadius: corner,
                borderBottomRightRadius: corner,
                borderBottomLeftRadius: corner,
              },
            }}
            onStyleChange={vi.fn()}
            hidden={false}
          />
        </TooltipProvider>,
      );
    });
    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="Corner radius"]',
    );
    expect(input?.value).toBe("radius-md");
    expect(
      input?.closest(".property-token-combobox")?.hasAttribute("data-bound"),
    ).toBe(true);
  });
});
