import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

import type { Plugin } from "vite";

/**
 * Keeps the toolkit's Base UI parts on the app's palette. The parts read the
 * toolkit's tokens (`--theme-*`, the 12-step `--brand-*` scale, the radius
 * scale), not the shadcn names in `app/global.css`, so this writes
 * `app/tokens/palette.css` from those names whenever `global.css` changes:
 * the toolkit's own palette generator fills the scales, and the shadcn values
 * stay the source of truth.
 */

export const PALETTE_ID = "app";
const GLOBAL_CSS = "app/global.css";
const PALETTE_CSS = "app/tokens/palette.css";

type Values = Record<string, string>;
type TokenMap = Record<string, string>;
interface AppearanceTokens {
  srgb: TokenMap;
  p3: TokenMap;
}
interface DesignSystem {
  SHADCN_SLOTS: readonly string[];
  createPalette(input: {
    brand: string;
    gray?: string;
    background?: { light?: string; dark?: string };
    status?: { danger?: string };
  }): { input: unknown; light: AppearanceTokens; dark: AppearanceTokens };
  paletteCss(palette: unknown, options: { id: string }): string;
}

const HEADER = `/* Generated from app/global.css by scripts/app-palette.ts. Do not edit:
 * change the shadcn values in global.css, or override a token in tokens.css. */`;

/** The declarations of the top-level `:root` and `.dark` rules. */
export function readShadcnValues(css: string): { light: Values; dark: Values } {
  const blocks = { light: {} as Values, dark: {} as Values };
  const rule = /(?:^|\n)(:root|\.dark)\s*\{([^}]*)\}/g;
  for (const [, selector, body = ""] of css.matchAll(rule)) {
    const target = selector === ":root" ? blocks.light : blocks.dark;
    for (const [, name = "", value = ""] of body.matchAll(
      /--([a-z0-9-]+)\s*:\s*([^;]+);/gi,
    )) {
      target[name] = value.trim();
    }
  }
  return { light: blocks.light, dark: { ...blocks.light, ...blocks.dark } };
}

function hslToHex(triplet: string): string | undefined {
  const match = /^(-?[\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%$/.exec(triplet);
  if (!match) return undefined;
  const h = (((Number(match[1]) % 360) + 360) % 360) / 360;
  const s = Number(match[2]) / 100;
  const l = Number(match[3]) / 100;
  const k = (n: number) => (n + h * 12) % 12;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return `#${[0, 8, 4]
    .map((n) =>
      Math.round(channel(n) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function luminance(hex: string): number {
  const linear = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}

function color(values: Values, slot: string): string {
  const hex = values[slot] && hslToHex(values[slot]);
  if (!hex) {
    throw new Error(
      `${GLOBAL_CSS} needs --${slot} as bare HSL channels, like "220 14% 96%"`,
    );
  }
  return hex;
}

// The generator builds both appearances; the one a palette doesn't use gets
// this stand-in ground and is discarded.
// guard:allow-raw-color — a throwaway input to the generator, never painted
const UNUSED_GROUND = { light: "#ffffff", dark: "#111111" };

// A dark-ground palette in :root (or a light one in .dark) is still generated
// for the ground it has: a light scale on a dark background has no readable
// text step, and the toolkit's generator refuses it.
function scales(ds: DesignSystem, values: Values): AppearanceTokens {
  const background = color(values, "background");
  const dark = luminance(background) < 0.18;
  const palette = ds.createPalette({
    brand: color(values, "primary"),
    gray: color(values, "muted-foreground"),
    background: dark
      ? { light: UNUSED_GROUND.light, dark: background }
      : { light: background, dark: UNUSED_GROUND.dark },
    ...(values.destructive && {
      status: { danger: color(values, "destructive") },
    }),
  });
  const tokens = dark ? palette.dark : palette.light;
  // The palette's own fill and label colors: the generator nudges step 9 and
  // guesses at a label color.
  tokens.srgb["--brand-9"] = "hsl(var(--primary))";
  tokens.srgb["--brand-contrast"] = "hsl(var(--primary-foreground))";
  delete tokens.p3["--brand-9"];
  delete tokens.p3["--brand-contrast"];
  return tokens;
}

function radiusPx(value: string | undefined): number | undefined {
  const match = value && /^([\d.]+)(px|rem)?$/.exec(value.trim());
  if (!match) return undefined;
  return Number(match[1]) * (match[2] === "rem" ? 16 : 1);
}

function block(selector: string, tokens: TokenMap): string {
  const body = Object.entries(tokens)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");
  return `${selector} {\n${body}\n}`;
}

export function renderPaletteCss(ds: DesignSystem, globalCss: string): string {
  const { light, dark } = readShadcnValues(globalCss);
  const root: TokenMap = {};
  // The toolkit's roles read --theme-*; only bridge names global.css sets, or
  // the toolkit's own `--X: var(--theme-X)` would make a cycle.
  for (const slot of ds.SHADCN_SLOTS) {
    if (slot in light) root[`--theme-${slot}`] = `var(--${slot})`;
  }
  // The toolkit's radius steps are Npx × this factor; 0.5rem keeps them as
  // shipped (a 6px control), and a 0 radius squares every part.
  const radius = radiusPx(light.radius);
  if (radius !== undefined) {
    root["--radius-factor"] = String(
      Math.round((Math.max(0, radius - 2) / 6) * 1000) / 1000,
    );
  }
  const palette = {
    input: null,
    light: scales(ds, light),
    dark: scales(ds, dark),
  };
  return [
    HEADER,
    block(":root:root", root),
    ds.paletteCss(palette, { id: PALETTE_ID }),
  ].join("\n\n");
}

async function loadDesignSystem(root: string): Promise<DesignSystem> {
  // The design system the installed toolkit was built against.
  const require = createRequire(path.join(root, "package.json"));
  const toolkit = require.resolve("@agent-native/toolkit/design-system/theme");
  const entry = createRequire(toolkit).resolve("@agent-native/design-system");
  return (await import(pathToFileURL(entry).href)) as DesignSystem;
}

export function appPalette(): Plugin {
  let root = process.cwd();
  let warn: (message: string) => void = console.warn;

  async function write() {
    const source = path.join(root, GLOBAL_CSS);
    const target = path.join(root, PALETTE_CSS);
    try {
      const css = renderPaletteCss(
        await loadDesignSystem(root),
        fs.readFileSync(source, "utf8"),
      );
      const current = fs.existsSync(target)
        ? fs.readFileSync(target, "utf8")
        : "";
      if (current !== `${css}\n`) fs.writeFileSync(target, `${css}\n`);
    } catch (error) {
      // A half-typed edit to global.css must not stop the dev server; the
      // last good palette stays in place.
      warn(
        `[app-palette] Kept ${PALETTE_CSS}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return {
    name: "app-palette",
    async configResolved(config) {
      root = config.root;
      warn = (message) => config.logger.warn(message);
      await write();
    },
    configureServer(server) {
      const source = path.join(root, GLOBAL_CSS);
      server.watcher.add(source);
      server.watcher.on("change", (file) => {
        if (path.resolve(file) === source) void write();
      });
    },
  };
}
