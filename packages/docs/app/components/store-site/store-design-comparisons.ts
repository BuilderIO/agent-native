// English editorial content, like the listing features. Localized guides retain
// their own recommendation and trial until a matching edition is available.
const guides = {
  photoshop: {
    app: "photocraft",
    relatedGuides: ["lightroom", "pixelmator", "illustrator"],
    relatedMods: [
      "photocraft-separate-texture",
      "photocraft-check-fringes",
      "compositor-compare-edits",
    ],
    alt: "Riviera open in PhotoCraft with its title, coast, sun, sky and paper layers visible",
    mod: "photocraft-history-wipe",
    customize: "Compare a retouch with the original",
    example:
      "Pin a history state before you change the contrast. With History wipe in PhotoCraft, drag the divider across the same edge to see where detail disappears. Installing the mod requires an AI connection and may use paid credits.",
    modAlt: "History wipe divider through a color test image in PhotoCraft",
  },
  figma: {
    app: "figcraft",
    relatedGuides: ["illustrator", "miro", "photoshop"],
    relatedMods: [
      "figcraft-check-tap-zones",
      "figcraft-stress-test-text",
      "openpencil-remap-fonts",
      "openpencil-spacing-guides",
    ],
    alt: "Three mobile travel screens side by side on the FigCraft canvas",
    mod: "figcraft-classic-tools",
    customize: "Move the toolbar to the top",
    example:
      "Classic UI docks tools above the FigCraft canvas and keeps Layers on the left and Design on the right. Connect an AI provider in Agent-Native to install the mod. Provider charges may apply.",
    modAlt: "FigCraft with the Classic UI toolbar above a Field notes cover",
  },
};

export function designComparison(slug: string) {
  return slug === "figma" || slug === "photoshop" ? guides[slug] : undefined;
}
