// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { CheckIcon, CopyIcon } from "@radix-ui/react-icons";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enUS from "../../../i18n/en-US";
import { DesignColorPicker } from "./DesignColorPicker";

// Resolve copy from the real English catalog so a misspelled key fails here.
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, string>) => {
    const found = key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        enUS,
      );
    if (typeof found !== "string") throw new Error(`Missing i18n key ${key}`);
    return found.replace(/\{\{(\w+)\}\}/g, (_, name) => options?.[name] ?? "");
  },
}));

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

function renderOpenPicker(
  props: Partial<React.ComponentProps<typeof DesignColorPicker>> = {},
) {
  act(() => {
    root.render(
      <TooltipProvider>
        <DesignColorPicker
          value="#ff0000"
          onChange={() => {}}
          open
          onOpenChange={() => {}}
          trigger={<button type="button">Open picker</button>}
          {...props}
        />
      </TooltipProvider>,
    );
  });
}

const popover = () =>
  document.querySelector<HTMLElement>(
    '[data-design-chrome-region="right-panel"]',
  )!;

function isBefore(first: Element, second: Element) {
  return Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
}

// oracle-change(templates/design/app/components/design/inspector/DesignColorPicker.open-stability.test.tsx): it tested the document-colors prop, which the picker no longer has
describe("DesignColorPicker surface", () => {
  it("is a 280px popover with no padding", () => {
    renderOpenPicker();
    const content = popover();
    // oracle-change: popover surface styling moved from Tailwind ring and border classes to the design-system popover part
    // oracle-change(templates/design/app/components/design/inspector/DesignColorPicker.surface.test.tsx): the 280px width, zero padding and per-pane heights are the paint-picker part's CSS, not utility classes
    expect(content.className).toContain("paint-picker");
    expect(content.style.height).toBe("464px");
  });

  it("lays out paint row, square, sliders, mode, eyedropper and fields", () => {
    renderOpenPicker();
    const content = popover();
    const query = (selector: string) =>
      content.querySelector<HTMLElement>(selector)!;

    const paintRow = query('button[aria-label="Solid"]');
    const square = query('[aria-label="Saturation and brightness"]');
    const eyedropper = query('button[aria-label="Pick color"]');
    const hue = query('input[type="range"][aria-label="H"]');
    const alpha = query('input[type="range"][aria-label="Opacity"]');
    const newSwatch = query('[role="img"][aria-label="New color"]');
    const mode = query('[aria-label="Color model"]');
    const hex = query('input[aria-label="Hex"]');
    const copy = query('button[aria-label="Copy value"]');

    const inOrder = [
      paintRow,
      square,
      hue,
      alpha,
      newSwatch,
      mode,
      eyedropper,
      hex,
      copy,
    ];
    for (let i = 1; i < inOrder.length; i++) {
      expect(isBefore(inOrder[i - 1]!, inOrder[i]!)).toBe(true);
    }
    expect(mode.textContent).toContain("Hex");
  });

  it("shows the Custom | Libraries header only when a token can be picked", () => {
    renderOpenPicker();
    expect(popover().querySelector('[role="tablist"]')).toBeNull();

    renderOpenPicker({
      onPickToken: () => {},
      tokens: {
        status: "ready",
        tokens: [{ name: "Brand", cssVar: "--brand", value: "#336699" }],
      },
    });
    const tabs = Array.from(
      popover().querySelectorAll<HTMLElement>('[role="tab"]'),
    );
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Custom", "Tokens"]);
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("false");
    expect(tabs[1]?.getAttribute("aria-selected")).toBe("true");
    expect(
      popover().querySelector('input[aria-label="Search tokens"]'),
    ).not.toBeNull();
    expect(popover().querySelector('input[aria-label="Hex"]')).toBeNull();

    act(() => tabs[0]!.click());
    expect(popover().querySelector('input[aria-label="Hex"]')).not.toBeNull();
  });

  it("opens on the requested side of its trigger", () => {
    renderOpenPicker({ side: "right" });
    expect(popover().getAttribute("data-side")).toBe("right");
  });
});

const iconPath = (Icon: typeof CheckIcon) =>
  /\sd="([^"]+)"/.exec(renderToStaticMarkup(<Icon />))?.[1] ?? "";
const drawsIcon = (button: HTMLElement, Icon: typeof CheckIcon) =>
  button.querySelector("svg path")?.getAttribute("d") === iconPath(Icon);

describe("DesignColorPicker copy button", () => {
  async function clickCopy(writeText: () => Promise<void>) {
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    renderOpenPicker({ value: "#3b82f6" });
    const button = popover().querySelector<HTMLButtonElement>(
      'button[aria-label="Copy value"]',
    )!;
    await act(async () => {
      button.click();
    });
    return button;
  }

  it("copies the CSS the picker writes and confirms with a check", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const button = await clickCopy(writeText);
    expect(writeText).toHaveBeenCalledWith("#3b82f6");
    expect(drawsIcon(button, CheckIcon)).toBe(true);
  });

  it("does not claim success when the clipboard write is refused", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    const button = await clickCopy(writeText);
    expect(writeText).toHaveBeenCalledWith("#3b82f6");
    expect(drawsIcon(button, CheckIcon)).toBe(false);
    expect(drawsIcon(button, CopyIcon)).toBe(true);
  });
});
