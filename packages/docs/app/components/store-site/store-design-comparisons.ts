// English editorial content, like the listing features. Localized guides retain
// their own recommendation and trial until a matching edition is available.
const guides = {
  photoshop: {
    app: "photocraft",
    relatedMods: [
      "photocraft-separate-texture",
      "photocraft-check-fringes",
      "compositor-compare-edits",
    ],
    alt: "Riviera open in PhotoCraft with its title, coast, sun, sky and paper layers visible",
    mod: "photocraft-history-wipe",
    customize: "Compare a retouch with the original",
    example:
      "PhotoCraft can already switch between edits. The History wipe mod puts both versions on the canvas at once. Drag the divider over a shadow to see how much detail a contrast adjustment brings out.",
    modAlt: "History wipe divider through a color test image in PhotoCraft",
  },
  figma: {
    app: "figcraft",
    relatedMods: [
      "figcraft-compare-gaps",
      "figcraft-stress-test-text",
      "openpencil-remap-fonts",
      "openpencil-spacing-guides",
    ],
    alt: "Three mobile travel screens side by side on the FigCraft canvas",
    mod: "figcraft-classic-tools",
    customize: "Move the toolbar to the top",
    example:
      "If you prefer a fixed workspace, the Classic UI mod puts the toolbar above the canvas. Layers stay on the left and design controls on the right, leaving the artwork clear of floating tools.",
    modAlt: "FigCraft with the Classic UI toolbar above a Field notes cover",
  },
};

export function designComparison(slug: string) {
  return slug === "figma" || slug === "photoshop" ? guides[slug] : undefined;
}
