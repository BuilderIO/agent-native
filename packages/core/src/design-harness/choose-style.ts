import { z } from "zod";

import type { designGuides } from "./guides.js";
import { getStyle, type ResolvedStyle, type StyleParams } from "./styles.js";

// The author interprets the brief in its original language. A layout narrows
// the candidates before tone is considered, so a poster can't displace a grid.
const compositions = {
  workspace: {
    technical: "night-shift",
    minimal: "walkthrough",
    bold: "switchgear",
    tactile: "mixing-desk",
  },
  schedule: {
    technical: "signal-board",
    minimal: "open-grid",
    editorial: "wire-report",
  },
  dashboard: {
    technical: "instrument",
    minimal: "control-room",
    bold: "type-index",
    cinematic: "afterglow",
  },
  "technical-drawing": {
    technical: "draft-table",
    minimal: "drafting-paper",
    tactile: "exploded-view",
    editorial: "test-bench",
  },
  "map-or-itinerary": {
    technical: "flight-path",
    editorial: "travel-log",
    playful: "story-map",
  },
  "step-by-step": {
    minimal: "contact-sheet",
    playful: "paper-trail",
    warm: "small-gestures",
    bold: "switchback",
  },
  "mobile-flow": {
    minimal: "pocket-guide",
    warm: "welcome-mat",
    playful: "daybreak",
    technical: "focus-field",
  },
  "poster-or-ticket": {
    bold: "block-print",
    editorial: "paste-up",
    minimal: "duotone",
    refined: "invitation",
    playful: "cut-letter",
  },
  "product-demo": {
    minimal: "negative-space",
    tactile: "mixing-desk",
    technical: "code-bridge",
    playful: "fan-deck",
    cinematic: "field-window",
    bold: "feature-wall",
  },
  "product-detail": {
    refined: "pedestal",
    technical: "viewfinder",
    tactile: "loupe",
    editorial: "field-notes",
    minimal: "courtyard",
  },
  publication: {
    editorial: "front-page",
    bold: "broadsheet",
    warm: "makers-mark",
    playful: "alcoves",
    refined: "runway",
  },
  reading: {
    editorial: "bound-volume",
    minimal: "reading-list",
    warm: "aside",
    refined: "fine-line",
  },
  gallery: {
    editorial: "print-room",
    minimal: "registration",
    bold: "street-grid",
    playful: "tile-work",
  },
  "visual-story": {
    cinematic: "wide-screen",
    editorial: "scene-cut",
    bold: "paint-stack",
    playful: "orbit",
  },
  hero: {
    minimal: "polar-light",
    warm: "ink-note",
    playful: "arcade",
    tactile: "foam",
    cinematic: "spectrum",
  },
} as const;

type Layout = keyof typeof compositions;

const tones = [
  "minimal",
  "technical",
  "editorial",
  "playful",
  "refined",
  "warm",
  "tactile",
  "bold",
  "cinematic",
] as const;

type Tone = (typeof tones)[number];

// Each layout registers presets for only some tones. A tone it lacks takes the
// first of these, closest first, that the layout has, so the result keeps the
// brief's character instead of the layout's first preset. Every list ranks all
// other tones, so every pair resolves.
export const nearestTones: Record<Tone, readonly Tone[]> = {
  minimal: [
    "refined",
    "technical",
    "editorial",
    "warm",
    "tactile",
    "cinematic",
    "playful",
    "bold",
  ],
  technical: [
    "minimal",
    "editorial",
    "bold",
    "tactile",
    "cinematic",
    "refined",
    "playful",
    "warm",
  ],
  editorial: [
    "refined",
    "minimal",
    "warm",
    "bold",
    "technical",
    "cinematic",
    "tactile",
    "playful",
  ],
  playful: [
    "warm",
    "bold",
    "tactile",
    "cinematic",
    "editorial",
    "minimal",
    "refined",
    "technical",
  ],
  refined: [
    "minimal",
    "editorial",
    "warm",
    "cinematic",
    "tactile",
    "technical",
    "bold",
    "playful",
  ],
  warm: [
    "playful",
    "tactile",
    "editorial",
    "refined",
    "minimal",
    "cinematic",
    "bold",
    "technical",
  ],
  tactile: [
    "warm",
    "playful",
    "technical",
    "bold",
    "editorial",
    "minimal",
    "refined",
    "cinematic",
  ],
  bold: [
    "playful",
    "cinematic",
    "editorial",
    "technical",
    "tactile",
    "warm",
    "minimal",
    "refined",
  ],
  cinematic: [
    "bold",
    "refined",
    "editorial",
    "technical",
    "playful",
    "minimal",
    "warm",
    "tactile",
  ],
};

const colors = {
  "dark-mint": "phosphor",
  "dark-cyan": "ultraviolet",
  "dark-amber": "signal",
  "dark-violet": "cosmos",
  "dark-rose": "dusk",
  "dark-gold": "gilt",
  "light-blue": "cobalt",
  "light-teal": "lagoon",
  "light-green": "orchard",
  "light-rose": "rose",
  "light-purple": "lilac",
  "warm-paper": "sand",
  "vivid-orange": "traffic",
  "vivid-yellow": "saffron",
  "vivid-lime": "lime",
  monochrome: "carbon",
} satisfies Record<string, StyleParams["palette"]>;

export const visualIntentSchema = z
  .strictObject({
    layout: z
      .enum(Object.keys(compositions) as Layout[])
      .describe("The main structure the user's task needs across screens."),
    tone: z.enum(tones),
    colors: z
      .enum(Object.keys(colors) as (keyof typeof colors)[])
      .optional()
      .describe(
        "Only when the brief specifies a close match. Exact user colors take precedence.",
      ),
  })
  .describe(
    "For new work and variations infer these traits from the user's brief, including its visual constraints. The server selects a style.",
  );

export type VisualIntent = z.infer<typeof visualIntentSchema>;

type Guide = keyof typeof designGuides;
const guideLayouts: Partial<Record<Guide, Layout>> = {
  charts: "dashboard",
  table: "schedule",
  mobile: "mobile-flow",
  "web-app": "workspace",
  artwork: "poster-or-ticket",
  "landing-page": "product-demo",
  components: "gallery",
  imagery: "visual-story",
};

export interface DesignStyleChoice {
  style: ResolvedStyle;
  layout: Layout;
  /** The tone the chosen preset was registered for; absent when only guides chose. */
  tone?: Tone;
  /** Set when the layout has no preset for the requested tone. */
  fallback?: { requestedTone: Tone; tone: Tone };
}

function presetForTone(
  candidates: Partial<Record<Tone, string>>,
  requested: Tone,
): { tone: Tone; id: string } {
  // A tone outside the vocabulary can still arrive from callers that skip the
  // schema; try every tone in order rather than throwing.
  const ranked = Object.hasOwn(nearestTones, requested)
    ? nearestTones[requested]
    : tones;
  for (const tone of [requested, ...ranked]) {
    const id = candidates[tone];
    if (id) return { tone, id };
  }
  throw new Error(`No composition registered for tone ${requested}`);
}

export function resolveDesignStyle(
  intent: VisualIntent | undefined,
  guides: readonly Guide[],
): DesignStyleChoice {
  // Older callers only send guides. Prefer a subject over a general surface.
  const guide = (Object.keys(guideLayouts) as Guide[]).find((key) =>
    guides.includes(key),
  );
  const layout =
    intent?.layout ?? (guide && guideLayouts[guide]) ?? "product-demo";
  const candidates: Partial<Record<Tone, string>> = compositions[layout];
  const params = intent?.colors ? { palette: colors[intent.colors] } : {};
  if (!intent) {
    const [first] = Object.values(candidates);
    if (!first) throw new Error(`No composition registered for ${layout}`);
    return { style: getStyle(first, params), layout };
  }
  const { tone, id } = presetForTone(candidates, intent.tone);
  return {
    style: getStyle(id, params),
    layout,
    tone,
    ...(tone === intent.tone
      ? {}
      : { fallback: { requestedTone: intent.tone, tone } }),
  };
}

export function chooseDesignStyle(
  intent: VisualIntent | undefined,
  guides: readonly Guide[],
) {
  return resolveDesignStyle(intent, guides).style;
}
