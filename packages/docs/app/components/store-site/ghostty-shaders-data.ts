// i18n-raw-literal-disable-file: English editorial guides have no localized route.

export type GhosttyShaderCategory = "cursor" | "lighting" | "retro";

export interface GhosttyShaderItem {
  id: string;
  name: string;
  origin: "community" | "original";
  category: GhosttyShaderCategory;
  categoryLabel: string;
  shortTag: string;
  summary: string;
  details: string;
  caption: string;
  mediaBase: string;
  width: number;
  height: number;
  fileName: string;
  configLine: string;
  downloadHref: string;
  author: string;
  sourceLabel: string;
  sourceHref: string;
  license: string;
  licenseHref: string;
  animationNote: string;
}

export const GHOSTTY_SHADERS_DIR = "~/.config/ghostty/shaders";

export const GHOSTTY_SHADER_CATEGORIES: readonly {
  id: "all" | GhosttyShaderCategory;
  label: string;
}[] = [
  { id: "all", label: "All (6)" },
  { id: "cursor", label: "Cursor (2)" },
  { id: "lighting", label: "Lighting & focus (2)" },
  { id: "retro", label: "Retro & CRT (2)" },
];

const MEDIA_BASE = "/store-preview/guides/ghostty-shaders";
const AGENT_NATIVE_SOURCE =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/public/store-preview/guides/ghostty-shaders";
const AGENT_NATIVE_LICENSE =
  "https://github.com/BuilderIO/agent-native/blob/main/LICENSE";

export const GHOSTTY_SHADERS: readonly [
  GhosttyShaderItem,
  ...GhosttyShaderItem[],
] = [
  {
    id: "cursor-warp",
    name: "Cursor Warp",
    origin: "community",
    category: "cursor",
    categoryLabel: "Cursor",
    shortTag: "Cursor",
    summary:
      "Elastic Neovide-style smear that follows your cursor across jumps.",
    details:
      "Stretches the cursor rectangle smoothly from its previous cell to the new one, so long jumps in Vim, diffs, or shell prompts stay easy to track without adding color clutter.",
    caption:
      "Cursor Warp stretching between code lines and the test prompt in Ghostty.",
    mediaBase: `${MEDIA_BASE}/cursor-warp`,
    width: 1156,
    height: 706,
    fileName: "cursor_warp.glsl",
    configLine: `custom-shader = ${GHOSTTY_SHADERS_DIR}/cursor_warp.glsl`,
    downloadHref:
      "https://raw.githubusercontent.com/sahaj-b/cursor-shaders/main/ghostty/cursor_warp.glsl",
    author: "Sahaj Bhatt",
    sourceLabel: "sahaj-b/cursor-shaders",
    sourceHref:
      "https://github.com/sahaj-b/cursor-shaders/blob/main/ghostty/cursor_warp.glsl",
    license: "MIT",
    licenseHref: "https://github.com/sahaj-b/cursor-shaders/blob/main/LICENSE",
    animationNote:
      "Save cursor_warp.glsl into ~/.config/ghostty/shaders/. Works with default custom-shader-animation = true (use always if a bar cursor freezes on unfocus).",
  },
  {
    id: "cursor-blaze",
    name: "Cursor Blaze",
    origin: "community",
    category: "cursor",
    categoryLabel: "Cursor",
    shortTag: "Cursor",
    summary: "Tapered warm comet streak behind fast cursor leaps.",
    details:
      "Draws a short orange-gold tapered streak whenever the cursor jumps across lines, then clears completely so surrounding code stays sharp.",
    caption:
      "Cursor Blaze drawing a tapered streak across jumps while code remains crisp.",
    mediaBase: `${MEDIA_BASE}/cursor-blaze`,
    width: 1156,
    height: 706,
    fileName: "cursor_blaze_tapered.glsl",
    configLine: `custom-shader = ${GHOSTTY_SHADERS_DIR}/cursor_blaze_tapered.glsl`,
    downloadHref:
      "https://raw.githubusercontent.com/KroneCorylus/ghostty-shader-playground/main/public/shaders/cursor_blaze_tapered.glsl",
    author: "Krone Corylus",
    sourceLabel: "KroneCorylus/ghostty-shader-playground",
    sourceHref:
      "https://github.com/KroneCorylus/ghostty-shader-playground/blob/main/public/shaders/cursor_blaze_tapered.glsl",
    license: "MIT",
    licenseHref:
      "https://github.com/KroneCorylus/ghostty-shader-playground/blob/main/LICENSE",
    animationNote:
      "Save cursor_blaze_tapered.glsl into ~/.config/ghostty/shaders/. Runs smoothly with default custom-shader-animation = true while Ghostty is focused.",
  },
  {
    id: "subtle-bloom",
    name: "Subtle Bloom",
    origin: "original",
    category: "lighting",
    categoryLabel: "Lighting & focus",
    shortTag: "Lighting",
    summary: "Gentle halo around bright syntax tokens and the active cursor.",
    details:
      "Samples a tight three-ring glow only above a brightness threshold so keywords, strings, and checkmarks lift slightly off dark themes without blurring body text.",
    caption:
      "Subtle Bloom adding a quiet halo to bright syntax colors and cursor highlights.",
    mediaBase: `${MEDIA_BASE}/subtle-bloom`,
    width: 1156,
    height: 706,
    fileName: "subtle-bloom.glsl",
    configLine: `custom-shader = ${GHOSTTY_SHADERS_DIR}/subtle-bloom.glsl`,
    downloadHref: `${MEDIA_BASE}/subtle-bloom.glsl`,
    author: "Agent-Native",
    sourceLabel: "BuilderIO/agent-native",
    sourceHref: `${AGENT_NATIVE_SOURCE}/subtle-bloom.glsl`,
    license: "MIT",
    licenseHref: AGENT_NATIVE_LICENSE,
    animationNote:
      "Save subtle-bloom.glsl into ~/.config/ghostty/shaders/. Set custom-shader-animation = false on battery to keep the glow without the subtle breathing pulse.",
  },
  {
    id: "cursor-spotlight",
    name: "Cursor Spotlight",
    origin: "original",
    category: "lighting",
    categoryLabel: "Lighting & focus",
    shortTag: "Focus",
    summary:
      "Soft radial highlight that glides with your cursor and dims unfocused panes.",
    details:
      "Smoothly eases a light pool and brief jump ring onto your active cursor position while quietly dimming the outer edges and unfocused Ghostty surfaces.",
    caption:
      "Cursor Spotlight gliding to each new edit point with a gentle jump ring.",
    mediaBase: `${MEDIA_BASE}/cursor-spotlight`,
    width: 1156,
    height: 706,
    fileName: "cursor-spotlight.glsl",
    configLine: `custom-shader = ${GHOSTTY_SHADERS_DIR}/cursor-spotlight.glsl`,
    downloadHref: `${MEDIA_BASE}/cursor-spotlight.glsl`,
    author: "Agent-Native",
    sourceLabel: "BuilderIO/agent-native",
    sourceHref: `${AGENT_NATIVE_SOURCE}/cursor-spotlight.glsl`,
    license: "MIT",
    licenseHref: AGENT_NATIVE_LICENSE,
    animationNote:
      "Save cursor-spotlight.glsl into ~/.config/ghostty/shaders/. Uses Ghostty’s focus uniform to dim inactive surfaces automatically with default custom-shader-animation = true.",
  },
  {
    id: "legible-crt",
    name: "Legible CRT",
    origin: "original",
    category: "retro",
    categoryLabel: "Retro & CRT",
    shortTag: "CRT",
    summary:
      "Subtle curved glass, fine scanlines, and corner vignette built for daily reading.",
    details:
      "Adds gentle barrel curvature, light horizontal scanlines, and tiny edge chromatic fringing while keeping regular 14–16pt monospace code comfortable to read.",
    caption:
      "Legible CRT framing the terminal in soft curved glass with subtle scanlines.",
    mediaBase: `${MEDIA_BASE}/legible-crt`,
    width: 1156,
    height: 706,
    fileName: "legible-crt.glsl",
    configLine: `custom-shader = ${GHOSTTY_SHADERS_DIR}/legible-crt.glsl`,
    downloadHref: `${MEDIA_BASE}/legible-crt.glsl`,
    author: "Agent-Native",
    sourceLabel: "BuilderIO/agent-native",
    sourceHref: `${AGENT_NATIVE_SOURCE}/legible-crt.glsl`,
    license: "MIT",
    licenseHref: AGENT_NATIVE_LICENSE,
    animationNote:
      "Save legible-crt.glsl into ~/.config/ghostty/shaders/. Safe to pair with custom-shader-animation = false on laptops to save battery while keeping curvature and scanlines.",
  },
  {
    id: "phosphor-sweep",
    name: "Phosphor Sweep",
    origin: "original",
    category: "retro",
    categoryLabel: "Retro & CRT",
    shortTag: "CRT",
    summary: "Warm amber phosphor glow with a quiet rolling refresh band.",
    details:
      "Pairs a soft amber bloom on bright glyphs with a slow vertical refresh wave across dark themes, giving a vintage display feel without sacrificing color syntax.",
    caption:
      "Phosphor Sweep passing a quiet warm refresh band across a dark coding session.",
    mediaBase: `${MEDIA_BASE}/phosphor-sweep`,
    width: 1156,
    height: 706,
    fileName: "phosphor-sweep.glsl",
    configLine: `custom-shader = ${GHOSTTY_SHADERS_DIR}/phosphor-sweep.glsl`,
    downloadHref: `${MEDIA_BASE}/phosphor-sweep.glsl`,
    author: "Agent-Native",
    sourceLabel: "BuilderIO/agent-native",
    sourceHref: `${AGENT_NATIVE_SOURCE}/phosphor-sweep.glsl`,
    license: "MIT",
    licenseHref: AGENT_NATIVE_LICENSE,
    animationNote:
      "Save phosphor-sweep.glsl into ~/.config/ghostty/shaders/. Keep default custom-shader-animation = true so the vertical refresh sweep glides continuously while focused.",
  },
];
