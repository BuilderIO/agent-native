// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { FontPreviewLabel } from "./font-family.js";
import type { GoogleFontCatalogEntry } from "./google-fonts.js";

const preview = vi.hoisted(() => ({
  status: undefined as "loaded" | undefined,
}));

vi.mock("./google-fonts.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./google-fonts.js")>();
  return {
    ...actual,
    getGoogleFontPreviewStatus: () => preview.status,
  };
});

const font: GoogleFontCatalogEntry = {
  family: "Inter",
  category: "Sans Serif",
  weights: [400],
  italicWeights: [],
  variable: false,
};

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

afterEach(() => {
  cleanup();
  preview.status = undefined;
  vi.unstubAllGlobals();
});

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
    const { rerender } = render(<FontPreviewLabel font={font} label="Inter" />);
    expect(
      document.querySelector("[data-font-preview='pending']"),
    ).toBeTruthy();

    preview.status = "loaded";
    await act(async () =>
      rerender(<FontPreviewLabel font={font} label="Inter" />),
    );

    expect(document.querySelector("[data-font-preview='loaded']")).toBeTruthy();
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
      Object.defineProperty(HTMLElement.prototype, "animate", previousAnimate);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
    }
  }
});
