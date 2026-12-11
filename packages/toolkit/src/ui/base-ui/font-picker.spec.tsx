// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type GoogleFontCatalogEntry,
  type GoogleFontCatalogState,
  resetGoogleFontsForTests,
  setGoogleFontCatalogLoader,
} from "../../design-tweaks/google-fonts.js";
import {
  FontPicker,
  type FontPickerProps,
  type FontPickerTokens,
} from "./font-picker.js";

const entry = (family: string): GoogleFontCatalogEntry => ({
  family,
  category: "Sans Serif",
  weights: [400],
  italicWeights: [],
  variable: false,
});

const catalog: GoogleFontCatalogState = {
  status: "ready",
  fonts: [entry("Inter"), entry("Lobster"), entry("Roboto Mono")],
};

const options = [
  { value: "sans-serif", label: "Sans Serif" },
  { value: "'Inter', sans-serif", label: "Inter" },
  { value: '"Brand Grotesk", sans-serif', label: "Brand Grotesk" },
];

const readyTokens: FontPickerTokens = {
  status: "ready",
  tokens: [
    { name: "Heading", cssVar: "--font-heading", value: "'Lobster', serif" },
    { name: "Body", cssVar: "--font-body", value: "'Inter', sans-serif" },
  ],
};

function press(element: Element) {
  fireEvent.pointerDown(element, { pointerType: "mouse", button: 0 });
  fireEvent.mouseDown(element, { button: 0 });
  fireEvent.pointerUp(element, { pointerType: "mouse", button: 0 });
  fireEvent.mouseUp(element, { button: 0 });
  fireEvent.click(element, { button: 0 });
}

async function openPicker(props: Partial<FontPickerProps> = {}) {
  const onValueChange = vi.fn();
  render(
    <FontPicker
      aria-label="Font"
      value="'Inter', sans-serif"
      options={options}
      catalog={catalog}
      onValueChange={onValueChange}
      {...props}
    />,
  );
  // oracle-change: the field is the combobox (search moved out of the popup into it), so the test opens it there
  const search = screen.getByRole("combobox", { name: "Font" });
  await act(async () => {
    search.focus();
    press(search);
  });
  await screen.findByRole("listbox");
  return { onValueChange, search };
}

async function openSources() {
  const trigger = screen.getByRole("button", { name: "Font sources" });
  await act(async () => {
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
  });
  await waitFor(() =>
    expect(trigger.getAttribute("aria-expanded")).toBe("true"),
  );
}

const optionNames = () =>
  screen.getAllByRole("option").map((option) => option.textContent);

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("")),
  );
});

afterEach(() => {
  cleanup();
  resetGoogleFontsForTests();
  vi.unstubAllGlobals();
});

describe("FontPicker trigger", () => {
  // oracle-change: the trigger is a combobox field (the input part) instead of a select trigger
  it("is a combobox field naming the font, or Mixed", () => {
    const { rerender } = render(
      <FontPicker
        aria-label="Font"
        value="'Inter', sans-serif"
        options={options}
        catalog={catalog}
        onValueChange={() => {}}
      />,
    );
    const field = screen.getByRole<HTMLInputElement>("combobox", {
      name: "Font",
    });
    expect(field.closest(".font-picker")).not.toBeNull();
    expect(field.closest<HTMLElement>(".input")?.dataset.variant).toBe(
      "surface",
    );
    expect(field.value).toBe("Inter");
    rerender(
      <FontPicker
        aria-label="Font"
        value="'Inter', sans-serif"
        mixed
        options={options}
        catalog={catalog}
        onValueChange={() => {}}
      />,
    );
    expect(field.value).toBe("Mixed");
  });

  it("names a token value by the token", () => {
    render(
      <FontPicker
        aria-label="Font"
        value="var(--font-heading)"
        tokens={readyTokens}
        catalog={catalog}
        onValueChange={() => {}}
      />,
    );
    expect(
      screen.getByRole<HTMLInputElement>("combobox", { name: "Font" }).value,
    ).toBe("Heading");
  });
});

describe("FontPicker placement", () => {
  it.each([
    ["below the field when the popup fits there", 100, 1000, "bottom"],
    [
      "beside the field, toward the roomier side, when it does not",
      600,
      1000,
      "left",
    ],
  ])("opens %s", async (_label, top, left, side) => {
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(left, top, 200, 24));
    try {
      await openPicker();
      const popup = document.querySelector(".font-picker-popup");
      expect(popup?.getAttribute("data-side")).toBe(side);
    } finally {
      rect.mockRestore();
    }
  });
});

describe("FontPicker fonts", () => {
  it("searches supplied fonts without sending their names to a remote service by default", async () => {
    const loader = vi.fn(async () => [entry("Remote")]);
    setGoogleFontCatalogLoader(loader);
    vi.stubGlobal("FontFace", class {});
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: new Set(),
    });
    try {
      const { search } = await openPicker();
      fireEvent.change(search, { target: { value: "lob" } });
      expect(screen.getByRole("option", { name: "Lobster" })).toBeTruthy();
      expect(fetch).not.toHaveBeenCalled();
      expect(loader).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(document, "fonts");
    }
  });

  it("keeps focus in the field, checks the selected font and chooses with the keyboard", async () => {
    const { onValueChange, search } = await openPicker();
    await waitFor(() => expect(document.activeElement).toBe(search));
    expect(optionNames()).toEqual([
      "Brand Grotesk",
      "Inter",
      "Lobster",
      "Roboto Mono",
    ]);
    const selected = screen.getByRole("option", { selected: true });
    expect(selected.textContent).toBe("Inter");
    expect(
      selected.querySelector(".combobox-item-indicator svg"),
    ).not.toBeNull();
    expect(selected.hasAttribute("data-highlighted")).toBe(true);

    fireEvent.keyDown(search, { key: "ArrowDown" });
    const active = document.querySelector("[data-highlighted]");
    expect(active?.textContent).toBe("Lobster");
    expect(search.getAttribute("aria-activedescendant")).toBe(active?.id);
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onValueChange).toHaveBeenCalledWith(
      expect.stringContaining("Lobster"),
    );
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("searches prefix matches first and offers a custom name", async () => {
    const { search } = await openPicker();
    fireEvent.change(search, { target: { value: "mono" } });
    expect(optionNames()).toEqual(["Roboto Mono", "mono"]);
    fireEvent.change(search, { target: { value: "lob" } });
    expect(optionNames()).toEqual(["Lobster", "lob"]);
  });

  // oracle-change: the popup is one combobox list, so the source menu went with its toolbar; typing filters and the source headings group the fonts
  it("windows a large catalog", async () => {
    await openPicker({
      catalog: {
        status: "ready",
        fonts: Array.from({ length: 1800 }, (_, index) =>
          entry(`Family ${index}`),
        ),
      },
    });
    expect(screen.getAllByRole("option").length).toBeLessThan(40);
  });

  it("says when the library failed to load", async () => {
    await openPicker({
      catalog: { status: "error", error: new Error("Catalog unavailable") },
    });
    expect(
      screen.getByText("Couldn't load the full font library."),
    ).toBeTruthy();
  });

  it("shows Add font only with an upload handler, and hands off to it", async () => {
    const onUpload = vi.fn();
    await openPicker();
    // oracle-change: Add font is the list's last row instead of a toolbar button
    expect(screen.queryByRole("option", { name: "Add font" })).toBeNull();
    cleanup();
    await openPicker({ onUpload });
    await act(async () =>
      press(screen.getByRole("option", { name: "Add font" })),
    );
    expect(onUpload).toHaveBeenCalledTimes(1);
  });

  // oracle-change: the popup has no close button; Escape in the field closes it, as in any combobox
  it("closes on Escape", async () => {
    const { search } = await openPicker();
    fireEvent.keyDown(search, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(search.getAttribute("aria-expanded")).toBe("false");
  });
});

// oracle-change: tokens lead the one list, set apart by a separator instead of a tab
describe("FontPicker tokens", () => {
  it("has no token separator without tokens", async () => {
    await openPicker();
    expect(document.querySelector(".font-picker-separator")).toBeNull();
  });

  it("lists tokens first for a token value and writes var() on choose", async () => {
    const { onValueChange, search } = await openPicker({
      value: "var(--font-body)",
      tokens: readyTokens,
    });
    expect(optionNames().slice(0, 2)).toEqual(["Heading", "Body"]);
    // oracle-change: a separator, not a Tokens heading, sets the tokens apart from the fonts
    expect(document.querySelector(".font-picker-separator")).not.toBeNull();
    expect(screen.getByRole("option", { selected: true }).textContent).toBe(
      "Body",
    );
    fireEvent.change(search, { target: { value: "hea" } });
    expect(optionNames()[0]).toBe("Heading");
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onValueChange).toHaveBeenCalledWith("var(--font-heading)");
  });

  it("lists Detach first under Tokens for a bound font and detaches", async () => {
    const onDetach = vi.fn();
    const { onValueChange } = await openPicker({
      value: "var(--font-body)",
      tokens: readyTokens,
      onDetach,
    });
    expect(optionNames().slice(0, 3)).toEqual([
      "Detach token",
      "Heading",
      "Body",
    ]);
    await act(async () =>
      fireEvent.click(screen.getByRole("option", { name: "Detach token" })),
    );
    expect(onDetach).toHaveBeenCalledTimes(1);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("says when tokens are loading or failed, above the fonts", async () => {
    const status = () =>
      document.querySelector<HTMLElement>(".font-picker-status");
    await openPicker({ tokens: { status: "loading" } });
    expect(status()?.dataset.state).toBe("loading");
    expect(status()?.textContent).toBe("Loading tokens");
    cleanup();

    await openPicker({ tokens: { status: "error" } });
    expect(status()?.dataset.state).toBe("error");
    expect(status()?.textContent).toBe("Couldn't load tokens.");
    cleanup();

    await openPicker({ tokens: { status: "ready", tokens: [] } });
    expect(status()).toBeNull();
    expect(document.querySelector(".font-picker-separator")).toBeNull();
  });
});
