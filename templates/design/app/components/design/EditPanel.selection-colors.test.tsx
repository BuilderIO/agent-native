// @vitest-environment happy-dom

/**
 * The Selection colors rows read each color the way the Fill field does: hex in
 * capitals, Display P3 and OKLCH in their own notation with the percent left out
 * at 100%, and a count after a color the selection uses more than once.
 */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { must } from "@/lib/design-tool-paste/test-support";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";

import { SelectionColorsProperties } from "./EditPanel";

let container: HTMLDivElement;
let root: Root;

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

function renderExpanded(colors: Array<{ value: string; count?: number }>) {
  const withProperty = colors.map((color) => ({
    property: "backgroundColor",
    ...color,
  }));
  act(() =>
    root.render(
      <TooltipProvider>
        <SelectionColorsProperties
          elements={[]}
          colors={withProperty}
          onColorChange={vi.fn()}
        />
      </TooltipProvider>,
    ),
  );
  act(() =>
    Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Show selection colors"))!
      .click(),
  );
}

const row = (value: string) =>
  container.querySelector<HTMLButtonElement>(`button[aria-label="${value}"]`)!;

const reading = (value: string) => {
  const field = must(row(value).closest(".input"));
  const text = must(
    field.querySelector<HTMLInputElement>('input[aria-label="Color"]'),
  ).value;
  const opacity = field.querySelector<HTMLInputElement>(
    'input[aria-label="Paint opacity"]',
  );
  return `${text}${opacity ? `${opacity.value}%` : ""}${field.querySelector(".input-slot[data-side=right] > span")?.textContent ?? ""}`;
};

describe("Selection colors rows", () => {
  it("read hex in capitals with the opacity", () => {
    renderExpanded([
      { value: "#171717" },
      { value: "rgba(10, 107, 214, 0.5)" },
    ]);
    expect(reading("#171717")).toBe("171717100%");
    expect(reading("rgba(10, 107, 214, 0.5)")).toBe("0A6BD650%");
  });

  it("read Display P3 and OKLCH in their own notation, with the percent left out at 100%", () => {
    renderExpanded([
      { value: "color(display-p3 0.09 0.09 0.09)" },
      { value: "oklch(72.4% 0.181 153)" },
    ]);
    expect(reading("color(display-p3 0.09 0.09 0.09)")).toBe(
      "P3 0.09 0.09 0.09",
    );
    expect(reading("oklch(72.4% 0.181 153)")).toBe("OKLCH 72.4 0.181 153");
    expect(row("oklch(72.4% 0.181 153)").title).toBe("oklch(72.4% 0.181 153)");
  });

  it("count a color the selection uses more than once", () => {
    renderExpanded([{ value: "#171717", count: 3 }]);
    expect(reading("#171717")).toBe("171717100%×3");
  });
});
