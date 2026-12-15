import {
  type ColorFormat,
  type Rgba,
  clamp,
  formatHex,
  hsvaToRgba,
  parseColor,
  rgbaToHsva,
} from "./color-model.js";
import {
  type Hsv,
  type Oklch,
  type Vec3,
  type WideColor,
  displayP3ToLinearSrgb,
  formatDisplayP3Css,
  formatLinearAsDisplayP3Css,
  formatLinearAsOklchCss,
  formatOklchCss,
  formatSrgbColorCss,
  gamutOf,
  hsvToRgb,
  linearSrgbToDisplayP3,
  linearSrgbToOklch,
  linearToRgbaGamutMapped,
  linearToSrgbTriple,
  mapToGamut,
  parseWideColor,
  rgbaToLinearSrgb,
  rgbToHsv,
  srgbTripleToLinear,
} from "./color-spaces.js";

/**
 * The color picker's model, apart from React.
 *
 * A picker color is the CSS string it was authored as, read into an UNCLAMPED
 * linear-sRGB triple plus alpha (see `color-spaces`), so a color outside sRGB
 * survives every edit. The FORMAT picks the notation the picker writes: Hex,
 * RGB, HSL and HSB write sRGB (hex, or RGB with alpha when translucent) and map a
 * wider color into sRGB first; Display P3 writes `color(display-p3 …)`; OKLCH
 * writes `oklch()`. A color already in the notation keeps its authored digits.
 */

export type ColorNotation = "srgb" | "display-p3" | "oklch";

export function formatNotation(format: ColorFormat): ColorNotation {
  if (format === "p3") return "display-p3";
  if (format === "oklch") return "oklch";
  return "srgb";
}

export interface PickerColor {
  linear: Vec3;
  alpha: number;
  /** The `oklch()` / `color()` reading, when the color was authored in one. */
  wide: WideColor | null;
  /** The color in sRGB, gamut-mapped when it is wider. */
  srgb: Rgba;
}

/** The color a CSS string holds, or null when it is not one the picker reads. */
export function readPickerColor(css: string): PickerColor | null {
  const parsed = parseWideColor(css);
  if (parsed?.kind === "ok") {
    const { linear, alpha } = parsed.color;
    return {
      linear,
      alpha,
      wide: parsed.color,
      srgb: linearToRgbaGamutMapped(linear, alpha),
    };
  }
  const srgb = parseColor(css);
  if (!srgb) return null;
  return { linear: rgbaToLinearSrgb(srgb), alpha: srgb.a, wide: null, srgb };
}

function trimNumber(value: number): string {
  return Number(value.toFixed(3)).toString();
}

/** sRGB as the design stores it: hex when opaque, RGB with alpha when translucent. */
export function formatSrgbCss(color: Rgba): string {
  if (color.a >= 1) return formatHex({ ...color, a: 1 });
  // guard:allow-raw-color — serializes the picked color, not a themed one
  return `rgba(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)}, ${trimNumber(color.a)})`;
}

/** The CSS a format writes for a color. A color wider than the format is mapped into it. */
export function writeColor(
  format: ColorFormat,
  linear: Vec3,
  alpha: number,
  oklchHueHint = 0,
): string {
  switch (formatNotation(format)) {
    case "display-p3":
      return formatLinearAsDisplayP3Css(linear, alpha);
    case "oklch":
      return formatLinearAsOklchCss(linear, alpha, oklchHueHint);
    case "srgb":
      return formatSrgbCss(linearToRgbaGamutMapped(linear, alpha));
  }
}

/**
 * The color at a new alpha, written in the format's notation. A color already
 * in that notation keeps its authored digits; any other is converted. null
 * when the string is not a color the picker reads.
 */
export function rewriteAlpha(
  format: ColorFormat,
  css: string,
  alpha: number,
  oklchHueHint = 0,
): string | null {
  const color = readPickerColor(css);
  if (!color) return null;
  const own: ColorNotation = color.wide?.notation ?? "srgb";
  if (own === formatNotation(format)) {
    if (color.wide?.notation === "oklch")
      return formatOklchCss(color.wide.oklch, alpha);
    if (color.wide?.notation === "display-p3")
      return formatDisplayP3Css(color.wide.p3, alpha);
    if (color.wide?.notation === "srgb")
      return formatSrgbColorCss(color.wide.srgb, alpha);
    return formatSrgbCss({ ...color.srgb, a: alpha });
  }
  return writeColor(format, color.linear, alpha, oklchHueHint);
}

/**
 * The format a color opens in: the notation it was authored in. An sRGB color
 * keeps the sRGB format already chosen, and falls back to hex from a wide one.
 */
export function formatForValue(css: string, current: ColorFormat): ColorFormat {
  const wide = readPickerColor(css)?.wide;
  if (wide?.notation === "oklch") return "oklch";
  if (wide?.notation === "display-p3") return "p3";
  return formatNotation(current) === "srgb" ? current : "hex";
}

export interface GamutFallbacks {
  /** The sRGB color a surface without wide color shows instead, as hex. */
  srgbHex: string;
  /** Set only when the color is past Display P3 too: what a P3 surface shows. */
  p3Css?: string;
}

/** Where a color falls back to on narrower screens, or null when it fits in sRGB. */
export function gamutFallbacks(linear: Vec3): GamutFallbacks | null {
  const gamut = gamutOf(linear);
  if (gamut === "srgb") return null;
  const srgbHex = formatHex({
    ...linearToRgbaGamutMapped(linear, 1),
    a: 1,
  }).toUpperCase();
  if (gamut === "p3") return { srgbHex };
  return {
    srgbHex,
    p3Css: formatLinearAsOklchCss(mapToGamut(linear, "p3"), 1),
  };
}

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** The color's saturation/brightness in Display P3 (the color mapped into P3 first). */
export function wideSquareHsv(linear: Vec3, hueHint: number): Hsv {
  const [r, g, b] = linearSrgbToDisplayP3(mapToGamut(linear, "p3"));
  return rgbToHsv([clampUnit(r), clampUnit(g), clampUnit(b)], hueHint);
}

export function linearFromWideSquare(hsv: Hsv): Vec3 {
  return displayP3ToLinearSrgb(hsvToRgb(hsv));
}

/** The pure hue at full saturation and brightness in Display P3, as CSS. */
export function wideHueColor(hue: number): string {
  return formatDisplayP3Css(hsvToRgb({ h: hue, s: 1, v: 1 }), 1);
}

const HUE_STOPS = [0, 60, 120, 180, 240, 300, 360];

const P3_HUE_TRACK = `linear-gradient(90deg, ${HUE_STOPS.map(wideHueColor).join(", ")})`;

const OKLCH_HUE_TRACK = `linear-gradient(90deg, ${HUE_STOPS.map((hue) => `oklch(75% 0.18 ${hue})`).join(", ")})`;

/** The hue strip of a wide format; undefined for sRGB, whose strip the slider draws itself. */
export function hueTrackBackground(format: ColorFormat): string | undefined {
  switch (formatNotation(format)) {
    case "display-p3":
      return P3_HUE_TRACK;
    case "oklch":
      return OKLCH_HUE_TRACK;
    case "srgb":
      return undefined;
  }
}

export interface ModeCell {
  key: string;
  /** Short letter shown in the field. */
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals: number;
}

export function p3Cells(p3: Vec3): ModeCell[] {
  return p3.map((value, index) => ({
    key: ["r", "g", "b"][index] ?? "r",
    label: ["R", "G", "B"][index] ?? "R",
    value,
    min: 0,
    max: 1,
    step: 0.004,
    decimals: 3,
  }));
}

export function oklchCells(oklch: Oklch): ModeCell[] {
  return [
    {
      key: "l",
      label: "L",
      value: oklch.l * 100,
      min: 0,
      max: 100,
      step: 0.5,
      decimals: 1,
    },
    {
      key: "c",
      label: "C",
      value: oklch.c,
      min: 0,
      max: 0.5,
      step: 0.002,
      decimals: 3,
    },
    {
      key: "h",
      label: "H",
      value: oklch.h,
      min: 0,
      max: 360,
      step: 1,
      decimals: 1,
    },
  ];
}

/** Display P3 channels for a color: as authored when it was, else the color mapped into P3. */
export function displayP3Of(color: PickerColor): Vec3 {
  if (color.wide?.notation === "display-p3") return color.wide.p3;
  const [r, g, b] = linearSrgbToDisplayP3(mapToGamut(color.linear, "p3"));
  return [clampUnit(r), clampUnit(g), clampUnit(b)];
}

/** OKLCH numbers for a color: as authored when it was, else read from the color. */
export function oklchOf(color: PickerColor, hueHint: number): Oklch {
  if (color.wide?.notation === "oklch") return color.wide.oklch;
  return linearSrgbToOklch(color.linear, hueHint);
}

export function withOklchCell(oklch: Oklch, key: string, value: number): Oklch {
  if (key === "l") return { ...oklch, l: value / 100 };
  if (key === "c") return { ...oklch, c: value };
  return { ...oklch, h: value };
}

export function withP3Cell(p3: Vec3, index: number, value: number): Vec3 {
  const next: Vec3 = [p3[0], p3[1], p3[2]];
  next[index] = value;
  return next;
}

export { clamp, hsvaToRgba, rgbaToHsva };

/**
 * The color `amount` (0..1) of the way from `first` to `second`, mixed the way
 * a CSS gradient mixes: channel by channel in gamma-encoded sRGB. Two sRGB
 * colors mix to sRGB; if either is wide the mix is written as `oklch()` so a
 * color outside sRGB is not clipped on the way. null when either is unreadable.
 */
export function mixPickerColors(
  first: string,
  second: string,
  amount: number,
): string | null {
  const a = readPickerColor(first);
  const b = readPickerColor(second);
  if (!a || !b) return null;
  const alpha = a.alpha + amount * (b.alpha - a.alpha);
  if (!a.wide && !b.wide) {
    return formatSrgbCss({
      r: Math.round(a.srgb.r + amount * (b.srgb.r - a.srgb.r)),
      g: Math.round(a.srgb.g + amount * (b.srgb.g - a.srgb.g)),
      b: Math.round(a.srgb.b + amount * (b.srgb.b - a.srgb.b)),
      a: alpha,
    });
  }
  const encodedA = linearToSrgbTriple(a.linear);
  const encodedB = linearToSrgbTriple(b.linear);
  const mixed = srgbTripleToLinear([
    encodedA[0] + amount * (encodedB[0] - encodedA[0]),
    encodedA[1] + amount * (encodedB[1] - encodedA[1]),
    encodedA[2] + amount * (encodedB[2] - encodedA[2]),
  ]);
  return formatLinearAsOklchCss(mixed, alpha);
}
