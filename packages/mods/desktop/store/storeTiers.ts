// Tier 1 Featured (top 8): highest-SEO alternatives, flagship Craft apps, and core dev/browser stack.
export const featuredAppIds = [
  "photocraft",
  "ghostty",
  "t3",
  "code-server",
  "figcraft",
  "zen",
  "filmcraft",
  "excalidraw",
] as const;

// Tier 2 high-priority pool: high-SEO Craft alternatives, hot dev/AI tools, and top browsers/media.
export const secondaryFeaturedAppIds = [
  "vectorcraft",
  "lightcraft",
  "pdfcraft",
  "wordcraft",
  "gridcraft",
  "deckcraft",
  "notecraft",
  "soundcraft",
  "effectcraft",
  "zed",
  "opencode",
  "comfyui",
  "posthog",
  "dbeaver",
  "brave",
  "immich",
  "compositor",
  "audacity",
  "hyperframes",
] as const;

const primary = new Set<string>(featuredAppIds);
const secondary = new Set<string>(secondaryFeaturedAppIds);

export function appTier(id: string) {
  return primary.has(id) ? 1 : secondary.has(id) ? 2 : 3;
}

// Input is already shuffled for the visit and filtered for the surface.
// Lead with six flagship apps. Give two rotating spots to the next tier,
// then fill gaps from either tier without promoting the general catalog.
export function featuredOrder<T extends { id: string }>(apps: readonly T[]) {
  const first = apps.filter((app) => primary.has(app.id));
  const second = apps.filter((app) => secondary.has(app.id));
  return [
    ...first.slice(0, 6),
    ...second.slice(0, 2),
    ...first.slice(6),
    ...second.slice(2),
  ];
}
