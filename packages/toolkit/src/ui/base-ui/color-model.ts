export type ColorFormat = "hex" | "rgb" | "hsl" | "hsb" | "p3" | "oklch";

/** sRGB with channels 0-255 and alpha 0-1. Channels may be fractional. */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Hue 0-360, saturation and brightness 0-100, alpha 0-1. Hue survives a gray or black color. */
export interface Hsva {
  h: number;
  s: number;
  v: number;
  a: number;
}

export interface ColorChannel {
  key: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
}

export const COLOR_FORMATS: readonly ColorFormat[] = [
  "hex",
  "rgb",
  "hsl",
  "hsb",
  "p3",
  "oklch",
];

const channel = (
  key: string,
  max: number,
  step: number,
  decimals: number,
): ColorChannel => ({ key, min: 0, max, step, decimals });

export const COLOR_CHANNELS: Readonly<Record<ColorFormat, ColorChannel[]>> = {
  hex: [],
  rgb: [
    channel("r", 255, 1, 0),
    channel("g", 255, 1, 0),
    channel("b", 255, 1, 0),
  ],
  hsl: [
    channel("h", 360, 1, 0),
    channel("s", 100, 1, 0),
    channel("l", 100, 1, 0),
  ],
  hsb: [
    channel("h", 360, 1, 0),
    channel("s", 100, 1, 0),
    channel("b", 100, 1, 0),
  ],
  p3: [
    channel("r", 1, 0.01, 3),
    channel("g", 1, 0.01, 3),
    channel("b", 1, 0.01, 3),
  ],
  oklch: [
    channel("l", 100, 0.1, 1),
    channel("c", 0.4, 0.001, 3),
    channel("h", 360, 0.1, 1),
  ],
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, decimals: number): number {
  const scale = 10 ** decimals;
  return Math.round(value * scale) / scale;
}

function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function fromLinear(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
}

type Vec = readonly [number, number, number];

function multiply(m: readonly Vec[], v: Vec): Vec {
  const [a, b, c] = m as readonly [Vec, Vec, Vec];
  const dot = (row: Vec) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2];
  return [dot(a), dot(b), dot(c)];
}

const SRGB_TO_XYZ: readonly Vec[] = [
  [0.4123907993, 0.3575843394, 0.1804807884],
  [0.2126390059, 0.7151686788, 0.0721923154],
  [0.0193308187, 0.1191947798, 0.9505321522],
];
const XYZ_TO_SRGB: readonly Vec[] = [
  [3.2409699419, -1.5373831776, -0.4986107603],
  [-0.9692436363, 1.8759675015, 0.0415550574],
  [0.0556300797, -0.2039769589, 1.0569715142],
];
const P3_TO_XYZ: readonly Vec[] = [
  [0.4865709486, 0.2656676932, 0.1982172852],
  [0.2289745641, 0.6917385218, 0.0792869141],
  [0, 0.0451133819, 1.0439443689],
];
const XYZ_TO_P3: readonly Vec[] = [
  [2.4934969119, -0.9313836179, -0.4027107845],
  [-0.8294889696, 1.7626640603, 0.0236246858],
  [0.0358458302, -0.0761723893, 0.956884524],
];

function linearRgb({ r, g, b }: Rgba): Vec {
  return [toLinear(r / 255), toLinear(g / 255), toLinear(b / 255)];
}

function fromLinearRgb(v: Vec, a: number): Rgba {
  return {
    r: clamp(fromLinear(v[0]) * 255, 0, 255),
    g: clamp(fromLinear(v[1]) * 255, 0, 255),
    b: clamp(fromLinear(v[2]) * 255, 0, 255),
    a,
  };
}

export function rgbaToHsva(color: Rgba, hue = 0): Hsva {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let h = hue;
  if (delta > 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = (h * 60 + 360) % 360;
  }
  return {
    h,
    s: max === 0 ? 0 : (delta / max) * 100,
    v: max * 100,
    a: color.a,
  };
}

export function hsvaToRgba({ h, s, v, a }: Hsva): Rgba {
  const sat = s / 100;
  const val = v / 100;
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return val - val * sat * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return { r: f(5) * 255, g: f(3) * 255, b: f(1) * 255, a };
}

function toHsl(color: Rgba): [number, number, number] {
  const { h, s, v } = rgbaToHsva(color);
  const l = (v / 100) * (1 - s / 200);
  const sl =
    l === 0 || l === 1 ? 0 : ((v / 100 - l) / Math.min(l, 1 - l)) * 100;
  return [h, sl, l * 100];
}

function fromHsl(h: number, s: number, l: number, a: number): Rgba {
  const sat = s / 100;
  const light = l / 100;
  const v = light + sat * Math.min(light, 1 - light);
  return hsvaToRgba({
    h,
    s: v === 0 ? 0 : 2 * (1 - light / v) * 100,
    v: v * 100,
    a,
  });
}

function toOklch(color: Rgba): [number, number, number] {
  const [r, g, b] = linearRgb(color);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.hypot(A, B);
  const hue =
    chroma < 1e-4 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return [L * 100, chroma, hue];
}

function fromOklch(l: number, c: number, h: number, a: number): Rgba {
  const L = l / 100;
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);
  const lp = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const mp = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const sp = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return fromLinearRgb(
    [
      4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp,
      -1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp,
      -0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp,
    ],
    a,
  );
}

function toP3(color: Rgba): Vec {
  const [r, g, b] = multiply(
    XYZ_TO_P3,
    multiply(SRGB_TO_XYZ, linearRgb(color)),
  );
  return [fromLinear(r), fromLinear(g), fromLinear(b)];
}

function fromP3(r: number, g: number, b: number, a: number): Rgba {
  const xyz = multiply(P3_TO_XYZ, [toLinear(r), toLinear(g), toLinear(b)]);
  return fromLinearRgb(multiply(XYZ_TO_SRGB, xyz), a);
}

/** The channel values a format edits, in the units its fields show. */
export function colorChannels(color: Rgba, format: ColorFormat): number[] {
  switch (format) {
    case "hex":
      return [];
    case "rgb":
      return [color.r, color.g, color.b];
    case "hsl":
      return toHsl(color);
    case "hsb": {
      const { h, s, v } = rgbaToHsva(color);
      return [h, s, v];
    }
    case "p3":
      return [...toP3(color)].map((c) => clamp(c, 0, 1));
    case "oklch":
      return toOklch(color);
  }
}

export function colorFromChannels(
  format: ColorFormat,
  channels: readonly number[],
  alpha: number,
): Rgba {
  const [c0 = 0, c1 = 0, c2 = 0] = channels;
  switch (format) {
    case "hex":
    case "rgb":
      return { r: c0, g: c1, b: c2, a: alpha };
    case "hsl":
      return fromHsl(c0, c1, c2, alpha);
    case "hsb":
      return hsvaToRgba({ h: c0, s: c1, v: c2, a: alpha });
    case "p3":
      return fromP3(c0, c1, c2, alpha);
    case "oklch":
      return fromOklch(c0, c1, c2, alpha);
  }
}

const byte = (n: number) =>
  Math.round(clamp(n, 0, 255))
    .toString(16)
    .padStart(2, "0");

export function formatHex(color: Rgba): string {
  const alpha = color.a < 1 ? byte(color.a * 255) : "";
  return `#${byte(color.r)}${byte(color.g)}${byte(color.b)}${alpha}`;
}

function alphaSuffix(color: Rgba): string {
  return color.a < 1 ? ` / ${round(color.a * 100, 1)}%` : "";
}

/** A CSS color string in the given format. */
export function formatColor(color: Rgba, format: ColorFormat): string {
  const n = (value: number, decimals = 0) => round(value, decimals);
  switch (format) {
    case "hex":
      return formatHex(color);
    case "rgb":
      // guard:allow-raw-color — serializes the picked color, not a themed one
      return `rgb(${n(color.r)} ${n(color.g)} ${n(color.b)}${alphaSuffix(color)})`;
    case "hsl": {
      const [h, s, l] = toHsl(color);
      // guard:allow-raw-color — serializes the picked color, not a themed one
      return `hsl(${n(h)} ${n(s)}% ${n(l)}%${alphaSuffix(color)})`;
    }
    case "hsb": {
      const { h, s, v } = rgbaToHsva(color);
      return `hsb(${n(h)} ${n(s)}% ${n(v)}%${alphaSuffix(color)})`;
    }
    case "p3": {
      const [r, g, b] = toP3(color).map((c) => n(clamp(c, 0, 1), 3));
      return `color(display-p3 ${r} ${g} ${b}${alphaSuffix(color)})`;
    }
    case "oklch": {
      const [l, c, h] = toOklch(color);
      return `oklch(${n(l, 1)}% ${n(c, 3)} ${n(h, 1)}${alphaSuffix(color)})`;
    }
  }
}

/** A hex string without its hash, uppercase, as the hex field shows it. */
export function formatHexField(color: Rgba): string {
  return formatHex(color).slice(1).toUpperCase();
}

function parseNumber(text: string, scale = 1): number | null {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === "none")
    return trimmed === "none" ? 0 : null;
  const percent = trimmed.endsWith("%");
  const value = Number(percent ? trimmed.slice(0, -1) : trimmed);
  if (!Number.isFinite(value)) return null;
  return percent ? (value / 100) * scale : value;
}

function parseAlpha(text: string | undefined): number | null {
  if (text === undefined) return 1;
  const value = parseNumber(text, 1);
  return value === null ? null : clamp(value, 0, 1);
}

const FUNCTION = /^([a-z0-9-]+)\(\s*(.*?)\s*\)$/i;

function parseHex(text: string): Rgba | null {
  const digits = text.startsWith("#") ? text.slice(1) : text;
  if (!/^[0-9a-f]+$/i.test(digits)) return null;
  const expanded =
    digits.length === 3 || digits.length === 4
      ? [...digits].map((d) => d + d).join("")
      : digits;
  if (expanded.length !== 6 && expanded.length !== 8) return null;
  const channelAt = (i: number) => parseInt(expanded.slice(i, i + 2), 16);
  return {
    r: channelAt(0),
    g: channelAt(2),
    b: channelAt(4),
    a: expanded.length === 8 ? channelAt(6) / 255 : 1,
  };
}

/**
 * Reads a hex, RGB, HSL, HSB, OKLCH or Display P3 string. Returns
 * null for anything else, including named colors.
 */
export function parseColor(input: string): Rgba | null {
  const text = input.trim();
  if (text === "") return null;
  const match = FUNCTION.exec(text);
  if (!match) return parseHex(text);
  const name = match.at(1)?.toLowerCase();
  const body = match.at(2)?.replace(/,/g, " ");
  if (name === undefined || body === undefined) return null;
  const slash = body.indexOf("/");
  const channelText = slash === -1 ? body : body.slice(0, slash);
  const alphaText = slash === -1 ? undefined : body.slice(slash + 1);
  const parts = channelText.trim().split(/\s+/);
  let alpha = parseAlpha(alphaText);
  if (alphaText === undefined && parts.length === 4 && name !== "color") {
    alpha = parseAlpha(parts.pop());
  }
  if (alpha === null) return null;
  const read = (scales: readonly number[]) => {
    if (parts.length !== 3) return null;
    const values = parts.map((p, i) => parseNumber(p, scales[i] ?? 1));
    return values.every((v) => v !== null) ? (values as number[]) : null;
  };
  switch (name) {
    case "rgb":
    case "rgba": {
      const v = read([255, 255, 255]);
      return (
        v && {
          r: clamp(v[0] ?? 0, 0, 255),
          g: clamp(v[1] ?? 0, 0, 255),
          b: clamp(v[2] ?? 0, 0, 255),
          a: alpha,
        }
      );
    }
    case "hsl":
    case "hsla": {
      const v = read([360, 100, 100]);
      return (
        v &&
        fromHsl(
          parseHue(parts[0]),
          clamp(v[1] ?? 0, 0, 100),
          clamp(v[2] ?? 0, 0, 100),
          alpha,
        )
      );
    }
    case "hsb":
    case "hsv": {
      const v = read([360, 100, 100]);
      return (
        v &&
        hsvaToRgba({
          h: parseHue(parts[0]),
          s: clamp(v[1] ?? 0, 0, 100),
          v: clamp(v[2] ?? 0, 0, 100),
          a: alpha,
        })
      );
    }
    case "oklch": {
      const v = read([100, 0.4, 360]);
      if (!v) return null;
      const lightness = parts[0]?.endsWith("%")
        ? (v[0] ?? 0)
        : (v[0] ?? 0) * 100;
      return fromOklch(
        clamp(lightness, 0, 100),
        Math.max(0, v[1] ?? 0),
        parseHue(parts[2]),
        alpha,
      );
    }
    case "color": {
      if (parts[0]?.toLowerCase() === "display-p3") {
        parts.shift();
        const v = read([1, 1, 1]);
        return (
          v &&
          fromP3(
            clamp(v[0] ?? 0, 0, 1),
            clamp(v[1] ?? 0, 0, 1),
            clamp(v[2] ?? 0, 0, 1),
            alpha,
          )
        );
      }
      if (parts[0]?.toLowerCase() === "srgb") {
        parts.shift();
        const v = read([1, 1, 1]);
        return (
          v && {
            r: clamp((v[0] ?? 0) * 255, 0, 255),
            g: clamp((v[1] ?? 0) * 255, 0, 255),
            b: clamp((v[2] ?? 0) * 255, 0, 255),
            a: alpha,
          }
        );
      }
      return null;
    }
    default:
      return null;
  }
}

function parseHue(text: string | undefined): number {
  const value = parseNumber((text ?? "0").replace(/deg$/i, ""), 360) ?? 0;
  return ((value % 360) + 360) % 360;
}

/** Whether two colors are the same after rounding to 8-bit channels. */
export function sameColor(a: Rgba, b: Rgba): boolean {
  return formatHex(a) === formatHex(b);
}

export function hueColor(hue: number): string {
  return formatHex(hsvaToRgba({ h: hue, s: 100, v: 100, a: 1 }));
}
