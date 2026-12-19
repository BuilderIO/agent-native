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
      "The History wipe mod lets you drag a divider across the image. See how the colors changed without switching back and forth.",
    reference: {
      name: "Photoshop",
      src: "https://helpx-prod.scene7.com/is/image/HelpxProd/History-panel-in-Photoshop-showing-multiple-image-?$pjpeg$&jpegSize=200&wid=1275",
      url: "https://helpx.adobe.com/photoshop/desktop/get-started/set-up-toolbars-panels/manage-image-states.html",
      alt: "Photoshop’s History panel with Revert selected",
      caption:
        "Select an earlier state in the History panel to see the whole image at that point. Select the latest state to return to your edit.",
    },
    modAlt: "History wipe divider through a color test image in PhotoCraft",
  },
  figma: {
    app: "figcraft",
    relatedMods: [
      "figcraft-simulate-colorblindness",
      "figcraft-stress-test-text",
      "openpencil-remap-fonts",
      "openpencil-spacing-guides",
    ],
    alt: "Three mobile travel screens side by side on the FigCraft canvas",
    mod: "figcraft-compare-gaps",
    customize: "Spot uneven spacing",
    example:
      "The Compare gaps mod flags the wider space between these cards. It’s useful when the row looks slightly off and you can’t tell why.",
    reference: {
      name: "Figma",
      src: "https://help.figma.com/hc/article_attachments/31937315078679",
      url: "https://help.figma.com/hc/en-us/articles/5731482952599-Toggle-on-auto-layout-in-designs",
      alt: "Figma’s Auto layout controls beside a selected frame",
      caption:
        "Select an auto layout frame and change the gap to adjust the spacing between its items together.",
    },
    modAlt: "Compare gaps marks the wider gap between cards in FigCraft",
  },
};

export function designComparison(slug: string) {
  return slug === "figma" || slug === "photoshop" ? guides[slug] : undefined;
}
