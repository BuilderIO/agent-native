import { describe, expect, it } from "vitest";

import {
  COLOR_FORMATS,
  colorChannels,
  colorFromChannels,
  formatColor,
  formatHex,
  hsvaToRgba,
  parseColor,
  rgbaToHsva,
  sameColor,
} from "./color-model.js";

const blue = { r: 10, g: 107, b: 214, a: 1 };

describe("color model", () => {
  it("converts to the OKLCH, HSL and HSB the design shows for #0A6BD6", () => {
    const [l = 0, c = 0, h = 0] = colorChannels(blue, "oklch");
    expect(l).toBeCloseTo(54.1, 0);
    expect(c).toBeCloseTo(0.183, 2);
    expect(h).toBeCloseTo(256.5, 0);
    const [hh = 0, ss = 0, ll = 0] = colorChannels(blue, "hsl");
    expect([Math.round(hh), Math.round(ss), Math.round(ll)]).toEqual([
      211, 91, 44,
    ]);
    const [bh = 0, bs = 0, bv = 0] = colorChannels(blue, "hsb");
    expect([Math.round(bh), Math.round(bs), Math.round(bv)]).toEqual([
      211, 95, 84,
    ]);
  });

  it("maps sRGB white and black to the same Display P3 and OKLCH extremes", () => {
    const white = { r: 255, g: 255, b: 255, a: 1 };
    for (const value of colorChannels(white, "p3"))
      expect(value).toBeCloseTo(1, 3);
    expect(colorChannels(white, "oklch")[0]).toBeCloseTo(100, 1);
    expect(colorChannels({ r: 0, g: 0, b: 0, a: 1 }, "oklch")[0]).toBeCloseTo(
      0,
      1,
    );
  });

  it("round-trips every format's channels back to the same 8-bit color", () => {
    for (const format of COLOR_FORMATS.filter((f) => f !== "hex")) {
      const back = colorFromChannels(format, colorChannels(blue, format), 1);
      expect(sameColor(back, blue)).toBe(true);
    }
  });

  it("round-trips between HSV and RGB and keeps hue for grays", () => {
    const hsva = rgbaToHsva(blue);
    expect(sameColor(hsvaToRgba(hsva), blue)).toBe(true);
    expect(rgbaToHsva({ r: 0, g: 0, b: 0, a: 1 }, 123).h).toBe(123);
  });

  it("parses and formats the supported color syntaxes", () => {
    expect(formatHex(parseColor("#0a6bd6") ?? blue)).toBe("#0a6bd6");
    expect(formatHex(parseColor("0A6BD6") ?? blue)).toBe("#0a6bd6");
    expect(formatHex(parseColor("#fff8") ?? blue)).toBe("#ffffff88");
    expect(parseColor("rgb(10, 107, 214)")).toEqual(blue);
    expect(parseColor("rgb(10 107 214 / 50%)")?.a).toBeCloseTo(0.5);
    expect(parseColor("rgba(10, 107, 214, 0.25)")?.a).toBeCloseTo(0.25);
    expect(formatColor(blue, "oklch")).toMatch(
      /^oklch\(54\.\d% 0\.183 256\.\d\)$/,
    );
    const parsed = parseColor(formatColor(blue, "oklch"));
    expect(parsed && sameColor(parsed, blue)).toBe(true);
    const p3 = parseColor(formatColor(blue, "p3"));
    expect(p3 && sameColor(p3, blue)).toBe(true);
    const hsl = parseColor("hsl(211 91% 44%)");
    expect(hsl && Math.abs(hsl.b - 214) < 2).toBe(true);
  });

  it("rejects text that is not a color", () => {
    for (const text of [
      "",
      "banana",
      "#12",
      "#gggggg",
      "rgb(1 2)",
      "oklch(a b c)",
    ])
      expect(parseColor(text)).toBeNull();
  });

  it("writes alpha into hex and the functional formats", () => {
    const half = { ...blue, a: 0.5 };
    expect(formatHex(half)).toBe("#0a6bd680");
    expect(formatColor(half, "rgb")).toBe("rgb(10 107 214 / 50%)");
  });
});
