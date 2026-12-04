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

import { FontPreviewLabel } from "../../design-tweaks/font-family.js";
import {
  type GoogleFontCatalogEntry,
  type GoogleFontCatalogState,
  resetGoogleFontsForTests,
} from "../../design-tweaks/google-fonts.js";

const preview = vi.hoisted(() => ({
  status: undefined as "loaded" | undefined,
}));

vi.mock("../../design-tweaks/google-fonts.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../design-tweaks/google-fonts.js")
    >();
  return {
    ...actual,
    getGoogleFontPreviewStatus: () => preview.status,
  };
});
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
  await act(async () => press(screen.getByRole("button", { name: "Font" })));
  const search = await screen.findByRole("combobox", { name: "Search" });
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

function contrastRatio(
  foreground: string,
  background: string,
  opacity: number,
) {
  const channels = (color: string) =>
    [1, 3, 5].map((index) =>
      Number.parseInt(color.slice(index, index + 2), 16),
    );
  const backgroundChannels = channels(background);
  const foregroundChannels = channels(foreground).map(
    (channel, index) =>
      channel * opacity + (backgroundChannels[index] ?? 0) * (1 - opacity),
  );
  const luminance = (rgb: number[]) => {
    const linear = rgb.map((channel) => {
      const normalized = channel / 255;
      return normalized <= 0.04045
        ? normalized / 12.92
        : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return (
      0.2126 * (linear[0] ?? 0) +
      0.7152 * (linear[1] ?? 0) +
      0.0722 * (linear[2] ?? 0)
    );
  };
  const foregroundLuminance = luminance(foregroundChannels);
  const backgroundLuminance = luminance(backgroundChannels);
  return (
    (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
    (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
  );
}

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
  preview.status = undefined;
  resetGoogleFontsForTests();
  vi.unstubAllGlobals();
});

describe("FontPicker trigger", () => {
  it("is a select trigger naming the font, or Mixed", () => {
    const { rerender } = render(
      <FontPicker
        aria-label="Font"
        value="'Inter', sans-serif"
        options={options}
        catalog={catalog}
        onValueChange={() => {}}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Font" });
    expect(trigger.className).toContain("select-trigger");
    expect(trigger.className).toContain("font-picker");
    expect(trigger.dataset.variant).toBe("surface");
    expect(trigger.textContent).toBe("Inter");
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
    expect(trigger.textContent).toBe("Mixed");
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
    expect(screen.getByRole("button", { name: "Font" }).textContent).toBe(
      "Heading",
    );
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
  it("focuses search, checks the selected font and chooses with the keyboard", async () => {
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
    expect(selected.querySelector(".font-picker-check svg")).not.toBeNull();
    expect(selected.hasAttribute("data-highlighted")).toBe(true);

    fireEvent.keyDown(search, { key: "ArrowDown" });
    const active = document.querySelector("[data-highlighted]");
    expect(active?.textContent).toBe("Lobster");
    expect(search.getAttribute("aria-activedescendant")).toBe(active?.id);
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onValueChange).toHaveBeenCalledWith(
      expect.stringContaining("Lobster"),
    );
    await waitFor(() =>
      expect(screen.queryByRole("combobox", { name: "Search" })).toBeNull(),
    );
  });

  it("searches prefix matches first and offers a custom name", async () => {
    const { search } = await openPicker();
    fireEvent.change(search, { target: { value: "mono" } });
    expect(optionNames()).toEqual(["Roboto Mono", "mono"]);
    fireEvent.change(search, { target: { value: "lob" } });
    expect(optionNames()).toEqual(["Lobster", "lob"]);
  });

  it("narrows the list to a source", async () => {
    await openPicker({ documentFonts: ["Lobster"] });
    expect(screen.queryByText("In this design")).toBeNull();
    expect(optionNames()[0]).toBe("Lobster");
    await openSources();
    await act(async () =>
      press(await screen.findByRole("menuitemradio", { name: "Google Fonts" })),
    );
    await waitFor(() =>
      expect(optionNames()).toEqual(["Inter", "Lobster", "Roboto Mono"]),
    );

    await openSources();
    await act(async () =>
      press(
        await screen.findByRole("menuitemradio", { name: "In this design" }),
      ),
    );
    await waitFor(() =>
      expect(optionNames()).toEqual(["Lobster", "Brand Grotesk"]),
    );
  });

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
    await openPicker({ catalog: { status: "error" } });
    expect(
      screen.getByText("Couldn't load the full font library."),
    ).toBeTruthy();
  });

  it("shows Add font only with an upload handler, and hands off to it", async () => {
    const onUpload = vi.fn();
    await openPicker();
    expect(screen.queryByRole("button", { name: "Add font" })).toBeNull();
    cleanup();
    await openPicker({ onUpload });
    await act(async () =>
      press(screen.getByRole("button", { name: "Add font" })),
    );
    expect(onUpload).toHaveBeenCalledTimes(1);
  });

  it("closes from its close button", async () => {
    await openPicker();
    await act(async () => press(screen.getByRole("button", { name: "Close" })));
    await waitFor(() =>
      expect(screen.queryByRole("combobox", { name: "Search" })).toBeNull(),
    );
  });
});

describe("FontPicker tokens", () => {
  it("keeps loaded font previews above AA contrast on the reported dark surfaces", async () => {
    const previousAnimate = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "animate",
    );
    const animationFrames: Keyframe[][] = [];
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value: (frames: Keyframe[] | PropertyIndexedKeyframes) => {
        if (Array.isArray(frames)) animationFrames.push(frames);
        return {} as Animation;
      },
    });
    try {
      const { rerender } = render(
        <FontPreviewLabel font={entry("Inter")} label="Inter" />,
      );
      expect(
        document.querySelector("[data-font-preview='pending']"),
      ).toBeTruthy();

      preview.status = "loaded";
      await act(async () =>
        rerender(<FontPreviewLabel font={entry("Inter")} label="Inter" />),
      );

      expect(
        document.querySelector("[data-font-preview='loaded']"),
      ).toBeTruthy();
      expect(animationFrames).toHaveLength(1);
      const initialOpacity = Number(animationFrames[0]?.[0]?.opacity);
      // These are the dark Storybook popover and its gray-a3 highlighted row.
      expect(
        contrastRatio("#e6e6e6", "#353535", initialOpacity),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio("#e6e6e6", "#262626", initialOpacity),
      ).toBeGreaterThanOrEqual(4.5);
    } finally {
      if (previousAnimate) {
        Object.defineProperty(
          HTMLElement.prototype,
          "animate",
          previousAnimate,
        );
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "animate");
      }
    }
  });

  it("has no Tokens tab without tokens", async () => {
    await openPicker();
    expect(screen.queryByRole("button", { name: "Tokens" })).toBeNull();
  });

  it("opens on Tokens for a token value and writes var() on choose", async () => {
    const { onValueChange, search } = await openPicker({
      value: "var(--font-body)",
      tokens: readyTokens,
    });
    expect(optionNames()).toEqual(["Heading", "Body"]);
    expect(screen.getByRole("option", { selected: true }).textContent).toBe(
      "Body",
    );
    fireEvent.change(search, { target: { value: "hea" } });
    expect(optionNames()).toEqual(["Heading"]);
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onValueChange).toHaveBeenCalledWith("var(--font-heading)");
  });

  it("tells loading, error and empty apart", async () => {
    await openPicker({ tokens: { status: "loading" } });
    const tabs = screen.getByRole("group", { name: "Font" });
    await act(async () =>
      press(within(tabs).getByRole("button", { name: "Tokens" })),
    );
    const state = () =>
      document.querySelector<HTMLElement>(".font-picker-status");
    expect(state()?.dataset.state).toBe("loading");
    expect(state()?.textContent).toBe("Loading tokens");
    cleanup();

    await openPicker({ tokens: { status: "error" } });
    await act(async () =>
      press(screen.getByRole("button", { name: "Tokens" })),
    );
    expect(state()?.dataset.state).toBe("error");
    expect(state()?.textContent).toBe("Couldn't load tokens.");
    cleanup();

    await openPicker({ tokens: { status: "ready", tokens: [] } });
    await act(async () =>
      press(screen.getByRole("button", { name: "Tokens" })),
    );
    expect(state()?.dataset.state).toBe("empty");
    expect(state()?.textContent).toBe("No font tokens");
  });
});
