// i18n-raw-literal-disable-file: English editorial guides have no localized route.

export interface GhosttyShaderItem {
  id: string;
  name: string;
  origin: "community" | "original";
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

const MEDIA_BASE = "/store-preview/guides/ghostty-shaders";
const AGENT_NATIVE_SOURCE =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/public/store-preview/guides/ghostty-shaders";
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
    summary: "Elastic Neovide-style smear that follows cursor jumps.",
    details:
      "Stretches the cursor smoothly from its previous cell to the new one, so long jumps in Vim, diffs, or shell prompts stay easy to follow without extra color clutter.",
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
      "Works with default custom-shader-animation = true (use always if a bar cursor freezes on unfocus).",
  },
  {
    id: "cursor-blaze",
    name: "Cursor Blaze",
    origin: "community",
    summary: "Warm tapered comet streak behind fast cursor leaps.",
    details:
      "Draws a brief orange-gold tapered streak whenever the cursor jumps across lines, then clears right away so surrounding code stays sharp.",
    caption:
      "Cursor Blaze drawing a tapered streak across jumps while code stays crisp.",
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
      "Runs smoothly with default custom-shader-animation = true while Ghostty is focused.",
  },
  {
    id: "cursor-ripple",
    name: "Cursor Ripple",
    origin: "original",
    summary: "Crisp expanding ring pulse wherever the cursor lands.",
    details:
      "Fires a tight concentric ring around the cursor after any jump across lines or panes, making it effortless to spot where you landed on a wide monitor.",
    caption:
      "Cursor Ripple sending a brief concentric ring from each landing line.",
    mediaBase: `${MEDIA_BASE}/cursor-ripple`,
    width: 1156,
    height: 706,
    fileName: "cursor-ripple.glsl",
    configLine: `custom-shader = ${GHOSTTY_SHADERS_DIR}/cursor-ripple.glsl`,
    downloadHref: `${MEDIA_BASE}/cursor-ripple.glsl`,
    author: "Agent-Native",
    sourceLabel: "BuilderIO/agent-native",
    sourceHref: `${AGENT_NATIVE_SOURCE}/cursor-ripple.glsl`,
    license: "MIT",
    licenseHref: AGENT_NATIVE_LICENSE,
    animationNote:
      "Lightweight single-pass pulse that works with default custom-shader-animation = true.",
  },
  {
    id: "subtle-bloom",
    name: "Subtle Bloom",
    origin: "original",
    summary: "Gentle halo around bright syntax tokens and the cursor.",
    details:
      "Adds a tight glow only above a brightness threshold so keywords, strings, and checkmarks lift gently off dark themes without blurring body text.",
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
      "Set custom-shader-animation = false on battery to keep the glow without the subtle breathing pulse.",
  },
  {
    id: "cursor-spotlight",
    name: "Cursor Spotlight",
    origin: "original",
    summary: "Soft focus pool that glides with your active cursor.",
    details:
      "Eases a soft radial highlight onto your cursor position while gently dimming the outer edges and inactive Ghostty surfaces.",
    caption:
      "Cursor Spotlight gliding to each new edit point with a gentle focus ring.",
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
      "Uses Ghostty’s focus uniform to dim inactive surfaces automatically with default custom-shader-animation = true.",
  },
  {
    id: "aurora-drift",
    name: "Aurora Drift",
    origin: "original",
    summary: "Slow northern-lights wash behind dark terminal backgrounds.",
    details:
      "Drifts a calm teal, indigo, and violet wave across empty dark background pixels while masking out foreground text so syntax stays razor sharp.",
    caption:
      "Aurora Drift gliding behind dark background cells while foreground code stays crisp.",
    mediaBase: `${MEDIA_BASE}/aurora-drift`,
    width: 1156,
    height: 706,
    fileName: "aurora-drift.glsl",
    configLine: `custom-shader = ${GHOSTTY_SHADERS_DIR}/aurora-drift.glsl`,
    downloadHref: `${MEDIA_BASE}/aurora-drift.glsl`,
    author: "Agent-Native",
    sourceLabel: "BuilderIO/agent-native",
    sourceHref: `${AGENT_NATIVE_SOURCE}/aurora-drift.glsl`,
    license: "MIT",
    licenseHref: AGENT_NATIVE_LICENSE,
    animationNote:
      "Best on dark themes with default custom-shader-animation = true, or set false for a static gradient wash.",
  },
  {
    id: "legible-crt",
    name: "Legible CRT",
    origin: "original",
    summary: "Subtle curved glass, fine scanlines, and corner vignette.",
    details:
      "Adds gentle barrel curvature, light horizontal scanlines, and slight edge fringing tuned to keep everyday 14-16pt monospace code comfortable to read.",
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
      "Safe to pair with custom-shader-animation = false on laptops to save battery while keeping curvature and scanlines.",
  },
  {
    id: "phosphor-sweep",
    name: "Phosphor Sweep",
    origin: "original",
    summary: "Warm amber phosphor glow with a quiet rolling refresh band.",
    details:
      "Pairs a soft amber bloom on bright glyphs with a slow vertical refresh wave across dark themes for a vintage display feel without losing syntax colors.",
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
      "Keep default custom-shader-animation = true so the vertical refresh sweep glides smoothly while focused.",
  },
];
