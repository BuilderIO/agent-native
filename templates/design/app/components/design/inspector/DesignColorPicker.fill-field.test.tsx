// @vitest-environment happy-dom

/**
 * The inspector's Fill field reads a paint in its own notation: `171717 100%`,
 * a token chip, `P3 0.09 0.09 0.09`, `OKLCH 72.4 0.181 153`, `Linear`, `Image`,
 * a shader's name. Only hex is uppercased, and P3 and OKLCH show the opacity
 * only when it is not 100. Typing into the field commits with Enter, cancels
 * with Escape, and writes the notation back.
 */

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { must } from "@/lib/design-tool-paste/test-support";

import type { DesignColorTokens } from "./color-picker-tokens";
import { DesignColorPicker, type DesignPaintType } from "./DesignColorPicker";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const TOKENS: DesignColorTokens = {
  status: "ready",
  tokens: [{ name: "Link", cssVar: "--link", value: "#0a6bd6" }],
};

function mount(
  props: Partial<React.ComponentProps<typeof DesignColorPicker>> & {
    value: string;
  },
) {
  const onChange = vi.fn();
  const onChangeComplete = vi.fn();
  const onOpacityChange = vi.fn();
  act(() =>
    root.render(
      <TooltipProvider>
        <DesignColorPicker
          onChange={onChange}
          onChangeComplete={onChangeComplete}
          onOpacityChange={onOpacityChange}
          {...props}
        />
      </TooltipProvider>,
    ),
  );
  return { onChange, onChangeComplete, onOpacityChange };
}

const field = () =>
  container.querySelector<HTMLElement>('.input[data-variant="surface"]');
const colorInput = () =>
  container.querySelector<HTMLInputElement>('input[aria-label="Color"]');
const opacityInput = () =>
  container.querySelector<HTMLInputElement>(
    'input[aria-label="Paint opacity"]',
  );
const reading = () =>
  `${colorInput()?.value ?? ""}${opacityInput() ? `${opacityInput()?.value}%` : ""}`;

function type(input: HTMLInputElement, value: string, key = "Enter") {
  act(() => {
    input.focus();
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
}

describe("a solid hex fill", () => {
  it("reads in capitals with its opacity: 171717 100%", () => {
    mount({ value: "#171717" });
    expect(colorInput()?.value).toBe("171717");
    expect(opacityInput()?.value).toBe("100");
    expect(field()?.textContent).toContain("%");
    expect(colorInput()?.closest(".input")?.className).toContain("uppercase");
  });

  it("reads an sRGB fill authored as rgb() as hex", () => {
    mount({
      value: "rgb(23, 23, 23)",
      authoredValue: "rgb(23, 23, 23)",
    });
    expect(colorInput()?.value).toBe("171717");
  });

  it("commits typed hex with Enter, keeping the opacity", () => {
    const { onChangeComplete } = mount({ value: "rgba(23, 23, 23, 0.5)" });
    expect(opacityInput()?.value).toBe("50");
    type(colorInput()!, "0A6BD6");
    expect(onChangeComplete).toHaveBeenCalledTimes(1);
    expect(onChangeComplete).toHaveBeenCalledWith("rgba(10, 107, 214, 0.5)");
  });

  it("puts the reading back on Escape and writes nothing", () => {
    const { onChange, onChangeComplete } = mount({ value: "#171717" });
    type(colorInput()!, "FF0000", "Escape");
    expect(colorInput()?.value).toBe("171717");
    expect(onChange).not.toHaveBeenCalled();
    expect(onChangeComplete).not.toHaveBeenCalled();
  });

  it("drops text that is not a color instead of writing it", () => {
    const { onChange, onChangeComplete } = mount({ value: "#171717" });
    type(colorInput()!, "not a color");
    expect(colorInput()?.value).toBe("171717");
    expect(onChange).not.toHaveBeenCalled();
    expect(onChangeComplete).not.toHaveBeenCalled();
  });

  it("accepts the other notations typed into it, and writes them as typed", () => {
    const { onChangeComplete } = mount({ value: "#171717" });
    type(colorInput()!, "P3 0.09 0.09 0.09");
    expect(onChangeComplete).toHaveBeenLastCalledWith(
      "color(display-p3 0.09 0.09 0.09)",
    );
  });

  it("changes the opacity from its own field", () => {
    const { onChangeComplete, onOpacityChange } = mount({ value: "#171717" });
    type(opacityInput()!, "40");
    expect(onOpacityChange).toHaveBeenCalledWith(40);
    expect(onChangeComplete).toHaveBeenLastCalledWith("rgba(23, 23, 23, 0.4)");
  });
});

describe("a Display P3 or OKLCH fill", () => {
  // oracle-change: the Fill field has no muted P3 name or chevron; the numbers are the input text and the swatch button opens the picker
  it("reads P3 as its numbers, and leaves out 100%", () => {
    mount({ value: "color(display-p3 0.09 0.09 0.09)" });
    expect(colorInput()?.value).toBe("P3 0.09 0.09 0.09");
    expect(opacityInput()).toBeNull();
    expect(field()?.textContent).not.toContain("%");
  });

  it("reads OKLCH the same way, with the lightness as a percent number", () => {
    mount({ value: "oklch(72.4% 0.181 153)" });
    expect(colorInput()?.value).toBe("OKLCH 72.4 0.181 153");
  });

  it("shows the opacity once it is not 100", () => {
    mount({ value: "color(display-p3 0.09 0.09 0.09 / 0.5)" });
    expect(opacityInput()?.value).toBe("50");
  });

  it("gives the numbers the field's room and the stored color in a title", () => {
    const stored = "oklch(70.8312% 0.157349 153.2147)";
    mount({ value: stored });
    expect(colorInput()?.value).toBe("OKLCH 70.8 0.157 153.2");
    expect(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Open color picker"]',
      )?.title,
    ).toBe(stored);
  });

  it("is one line of text to edit, and commits what is typed as that notation", () => {
    const { onChangeComplete } = mount({
      value: "oklch(72.4% 0.181 153)",
    });
    expect(colorInput()?.value).toBe("OKLCH 72.4 0.181 153");
    type(colorInput()!, "OKLCH 50 0.1 20");
    expect(onChangeComplete).toHaveBeenCalledWith("oklch(50% 0.1 20)");
  });
});

describe("other CSS colors", () => {
  it("read as written, keeping their case", () => {
    mount({ value: "rgb(102, 51, 153)", authoredValue: "rebeccapurple" });
    expect(colorInput()?.value).toBe("rebeccapurple");
    expect(colorInput()?.className).not.toContain("uppercase");
  });

  it("are written back as typed", () => {
    const { onChangeComplete } = mount({
      value: "rgb(102, 51, 153)",
      authoredValue: "rebeccapurple",
    });
    type(colorInput()!, "hsl(210, 50%, 40%)");
    expect(onChangeComplete).toHaveBeenCalledWith("hsl(210, 50%, 40%)");
  });
});

describe("a fill bound to a token", () => {
  it("shows the token's chip, its resolved color on the swatch, and the opacity", () => {
    mount({
      value: "#0a6bd6",
      boundToken: "--link",
      tokens: TOKENS,
      onPickToken: vi.fn(),
    });
    // oracle-change: a bound fill shows the token's CSS name as a chip, matching number fields
    expect(reading()).toBe("link100%");
    expect(colorInput()?.readOnly).toBe(true);
    const swatch = must(
      container.querySelector<HTMLElement>(".color-swatch .color-swatch-paint"),
    );
    // oracle-change: a bound fill shows the token's CSS name as a chip, matching number fields
    expect(swatch.style.backgroundColor).toBe("#0a6bd6");
  });

  it("names the property until the token list has loaded", () => {
    mount({
      value: "#0a6bd6",
      boundToken: "--link",
      tokens: { status: "loading" },
      onPickToken: vi.fn(),
    });
    expect(reading()).toBe("link100%");
  });

  it("asks for the token list even while closed, to name the token", () => {
    const onRequestTokens = vi.fn();
    mount({
      value: "#0a6bd6",
      boundToken: "--link",
      onRequestTokens,
    });
    expect(onRequestTokens).toHaveBeenCalled();
  });
});

describe("a paint that is not a color", () => {
  const paint = (type: DesignPaintType, extra: object = {}) =>
    mount({
      value:
        type === "image"
          ? 'url("https://example.test/a.png")'
          : "linear-gradient(90deg, #171717 0%, #0a6bd6 100%)",
      paintType: type,
      ...extra,
    });

  it.each([
    ["linear", "Linear"],
    ["radial", "Radial"],
    ["angular", "Angular"],
    ["diamond", "Diamond"],
    ["image", "Image"],
  ] as const)("%s names itself %s, with its opacity", (type, name) => {
    paint(type);
    expect(reading()).toBe(`${name}100%`);
    expect(colorInput()?.readOnly).toBe(true);
  });

  it("has no text to type: the swatch opens the picker", () => {
    paint("linear");
    expect(
      container.querySelector('button[aria-label="Open color picker"]'),
    ).not.toBeNull();
  });
});

describe("the swatch", () => {
  it("opens the picker", () => {
    const onOpenChange = vi.fn();
    mount({ value: "#171717", onOpenChange });
    act(() =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Open color picker"]',
        )
        ?.click(),
    );
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it("opens the picker when the bound token chip is clicked", () => {
    const onOpenChange = vi.fn();
    mount({
      value: "#0a6bd6",
      boundToken: "--link",
      tokens: TOKENS,
      onPickToken: vi.fn(),
      onOpenChange,
    });

    const chip = must(
      container.querySelector<HTMLElement>(".property-token-badge > span"),
    );
    act(() => chip.click());

    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it("does not open from the bound token chip when disabled", () => {
    const onOpenChange = vi.fn();
    mount({
      value: "#0a6bd6",
      boundToken: "--link",
      tokens: TOKENS,
      onPickToken: vi.fn(),
      onOpenChange,
      disabled: true,
    });

    const chip = must(
      container.querySelector<HTMLElement>(".property-token-badge > span"),
    );
    act(() => chip.click());

    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
