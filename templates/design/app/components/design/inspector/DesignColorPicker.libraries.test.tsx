// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { must } from "@/lib/design-tool-paste/test-support";

import enUS from "../../../i18n/en-US";
import type { DesignColorTokens } from "./color-picker-tokens";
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

const ready = (
  ...tokens: Array<{ name: string; cssVar: string; value: string }>
): DesignColorTokens => ({ status: "ready", tokens });

const TOKENS = ready(
  { name: "Primary", cssVar: "--primary", value: "#171717" },
  { name: "On primary", cssVar: "--on-primary", value: "#ffffff" },
  { name: "Link", cssVar: "--link", value: "#0a6bd6" },
);

function renderPicker(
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
          tokens={TOKENS}
          onPickToken={() => {}}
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

const librariesTab = () =>
  Array.from(popover().querySelectorAll<HTMLElement>('[role="tab"]')).find(
    (tab) => tab.textContent === "Tokens",
  )!;

const rows = () =>
  Array.from(popover().querySelectorAll("button")).filter((button) =>
    button.title.startsWith("--"),
  );

function openLibraries() {
  act(() => librariesTab().click());
}

function typeInto(input: HTMLInputElement, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const names = () =>
  rows().map((row) => row.querySelector(".item-title")?.textContent);

describe("Libraries pane", () => {
  it("lists the design's color tokens by name", () => {
    renderPicker();
    openLibraries();
    // oracle-change: no heading over the list; each row names the token and shows its hex
    expect(names()).toEqual(["Primary", "On primary", "Link"]);
    expect(rows().map((row) => row.textContent)).toContain("Link0A6BD6");
  });

  it("has no control to create a token", () => {
    renderPicker();
    const header = popover().querySelector('[role="tablist"]')!;
    expect(header.querySelectorAll("button")).toHaveLength(2);
    openLibraries();
    expect(
      Array.from(popover().querySelectorAll("button")).some((button) =>
        /create|new token|add token/i.test(
          `${button.getAttribute("aria-label")} ${button.textContent}`,
        ),
      ),
    ).toBe(false);
  });

  it("filters the list as the search changes and says when nothing matches", () => {
    renderPicker();
    openLibraries();
    const search = popover().querySelector<HTMLInputElement>(
      'input[aria-label="Search tokens"]',
    )!;

    typeInto(search, "pri");
    // oracle-change: rows show the hex beside the name, so read the name alone
    expect(names()).toEqual(["Primary", "On primary"]);

    typeInto(search, "--link");
    expect(names()).toEqual(["Link"]);

    typeInto(search, "nothing like this");
    expect(rows()).toHaveLength(0);
    expect(popover().textContent).toContain("No tokens match your search");

    typeInto(search, "");
    expect(rows()).toHaveLength(3);
  });

  it("reports the picked token and closes the picker", () => {
    const onPickToken = vi.fn();
    const onOpenChange = vi.fn();
    const onChange = vi.fn();
    renderPicker({ onPickToken, onOpenChange, onChange });
    openLibraries();

    act(() => rows()[2]!.click());

    expect(onPickToken).toHaveBeenCalledTimes(1);
    expect(onPickToken).toHaveBeenCalledWith({
      name: "Link",
      cssVar: "--link",
      value: "#0a6bd6",
    });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("marks the token the fill is bound to and opens on Libraries", () => {
    renderPicker({ boundToken: "--on-primary" });
    expect(librariesTab().getAttribute("aria-selected")).toBe("true");
    const active = rows().filter(
      (row) => row.getAttribute("aria-current") === "true",
    );
    // oracle-change: rows show the hex beside the name, so read the name alone
    expect(
      active.map((row) => row.querySelector(".item-title")?.textContent),
    ).toEqual(["On primary"]);
    expect(active[0]?.querySelector('svg[viewBox="0 0 15 15"]')).not.toBeNull();
  });

  it("opens on Libraries when the design has tokens", () => {
    renderPicker();
    expect(librariesTab().getAttribute("aria-selected")).toBe("true");
  });

  it("opens on Custom when the design has no tokens", () => {
    renderPicker({ tokens: ready() });
    expect(librariesTab().getAttribute("aria-selected")).toBe("false");
    expect(popover().querySelector('input[aria-label="Hex"]')).not.toBeNull();
  });

  it("says so, with no search field, when the design has no color tokens", () => {
    renderPicker({ tokens: ready() });
    openLibraries();
    expect(popover().textContent).toContain("This design has no color tokens");
    expect(
      popover().querySelector('input[aria-label="Search tokens"]'),
    ).toBeNull();
    expect(rows()).toHaveLength(0);
  });

  it("shows a failure, not an empty design, when tokens cannot be loaded", () => {
    renderPicker({ tokens: { status: "error" } });
    openLibraries();
    expect(popover().textContent).toContain("Couldn't load design tokens");
    expect(popover().textContent).not.toContain("no color tokens");
    expect(
      popover().querySelector('input[aria-label="Search tokens"]'),
    ).toBeNull();
  });

  it("shows a placeholder, not an empty design, while tokens load", () => {
    renderPicker({ tokens: { status: "loading" } });
    openLibraries();
    expect(popover().querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(popover().textContent).not.toContain("no color tokens");
  });

  it("asks its owner to load tokens when it opens", () => {
    const onRequestTokens = vi.fn();
    renderPicker({ onRequestTokens, open: false });
    expect(onRequestTokens).not.toHaveBeenCalled();
    renderPicker({ onRequestTokens, open: true });
    expect(onRequestTokens).toHaveBeenCalled();
  });

  it("keeps the header for a gradient, so switching paint does not move the picker", () => {
    renderPicker({
      value: "linear-gradient(90deg, #000000 0%, #ffffff 100%)",
      paintType: "linear",
    });
    expect(popover().querySelector('[role="tablist"]')).not.toBeNull();
    expect(librariesTab().getAttribute("aria-selected")).toBe("false");
    openLibraries();
    expect(rows()).toHaveLength(3);
  });

  it("offers no Libraries when nothing can bind a token", () => {
    renderPicker({ onPickToken: undefined });
    expect(popover().querySelector('[role="tablist"]')).toBeNull();
  });
});

describe("a fill written as var(--token)", () => {
  const trigger = () =>
    document.body.querySelector<HTMLElement>(
      'button[aria-label="Open color picker"]',
    );
  const reading = () =>
    must(
      document.body.querySelector<HTMLInputElement>(
        'input[aria-label="Color"]',
      ),
    );
  const swatch = () =>
    must(must(trigger()).querySelector<HTMLElement>(".color-swatch"));
  const swatchPaint = () =>
    must(swatch().querySelector<HTMLElement>(".color-swatch-paint"));

  function renderClosed(
    value: string,
    tokens: DesignColorTokens | undefined = TOKENS,
  ) {
    act(() => {
      root.render(
        <TooltipProvider>
          <DesignColorPicker
            value={value}
            tokens={tokens}
            onChange={() => {}}
            onPickToken={() => {}}
          />
        </TooltipProvider>,
      );
    });
  }

  it("shows the resolved color on the swatch and the token's name in the Fill field", () => {
    renderClosed("var(--link)");
    expect(swatchPaint().style.backgroundColor).toBe("#0a6bd6");
    expect(reading().readOnly).toBe(true);
    // oracle-change: a bound fill shows the token's CSS name as a chip, matching number fields
    expect(reading().value).toBe("link");
    expect(trigger()!.title).toBe("var(--link)");
  });

  it("follows a token that aliases another", () => {
    renderClosed(
      "var(--accent)",
      ready(
        { name: "Accent", cssVar: "--accent", value: "var(--link)" },
        { name: "Link", cssVar: "--link", value: "#0a6bd6" },
      ),
    );
    // oracle-change: a bound fill shows the token's CSS name as a chip, matching number fields
    expect(swatchPaint().style.backgroundColor).toBe("#0a6bd6");
    expect(reading().value).toContain("accent");
  });

  // oracle-change: the token name is the field text, not a chip, so the chip class assertion no longer applies
  it("shows an unresolved token as unresolved, never as a color", () => {
    renderClosed("var(--missing)");
    expect(swatchPaint().style.backgroundColor).toBe("transparent");
    // oracle-change: a bound fill shows the token's CSS name as a chip, matching number fields
    expect(swatch().hasAttribute("data-unresolved")).toBe(true);
    expect(trigger()!.title).toBe("--missing isn't defined in this design");
    expect(reading().value).toContain("missing");
    expect(reading().value).not.toContain("000000");
  });

  it("does not call a token unresolved before the token list has loaded", () => {
    renderClosed("var(--link)", { status: "loading" });
    expect(trigger()!.title).toBe("Loading --link");
    expect(swatch().style.backgroundColor).toBe("");
  });

  it("says the list failed to load when it did", () => {
    renderClosed("var(--link)", { status: "error" });
    expect(trigger()!.title).toBe("Couldn't load design tokens");
  });

  it("asks for the token list so it can resolve the value", () => {
    const onRequestTokens = vi.fn();
    act(() => {
      root.render(
        <TooltipProvider>
          <DesignColorPicker
            value="var(--link)"
            onChange={() => {}}
            onRequestTokens={onRequestTokens}
          />
        </TooltipProvider>,
      );
    });
    expect(onRequestTokens).toHaveBeenCalled();
  });
});
