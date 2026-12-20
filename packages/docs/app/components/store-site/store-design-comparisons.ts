// English editorial content, like the listing features. Localized guides retain
// their own recommendation and trial until a matching edition is available.
const guides = {
  photoshop: {
    app: "photocraft",
    alt: "PhotoCraft with a photo of an alpine lake open",
    galleryPair: {
      app: {
        src: "/store-preview/samples/curves-photocraft.webp",
        alt: "A sunset in PhotoCraft with the Curves adjustment expanded",
      },
      original: {
        src: "/store-preview/samples/curves-photoshop.webp",
        alt: "The same sunset in Photoshop with the Curves properties open",
      },
    },
    editor: {
      src: "/store-preview/samples/lake-photoshop.webp",
      width: 3110,
      height: 1952,
      alt: "Photoshop with the same alpine lake photograph open",
    },
    canvas:
      "PhotoCraft keeps the toolbar on the left and stacks adjustment controls above the layers on the right.",
    originalCanvas:
      "Photoshop puts tool options across the top. The dock on the right groups Properties, Layers and other panels into tabs.",
    detail: {
      src: "/store-preview/samples/riviera-editor.webp",
      alt: "Riviera poster with five layers visible in PhotoCraft",
      caption: // i18n-ignore: English editorial edition only.
        "The title, coastline, sun and sky sit on separate layers. Select the sun to move it without disturbing the lettering.",
    },
    originalDetail: {
      src: "/store-preview/samples/riviera-photoshop.webp",
      alt: "Riviera poster with the same layers in Photoshop",
      caption: // i18n-ignore: English editorial edition only.
        "Photoshop opens the same five layers. The title is an image in this file, so changing the wording means replacing the lettering.",
    },
    mod: "photocraft-history-wipe",
    customize: "The editing interface",
    overview:
      "Both editors put the canvas between a narrow toolbar and a stack of panels. Compare the same photo and layered poster in each workspace.",
    summary: // i18n-ignore: English editorial edition only.
      "The biggest difference is **what you need to deliver**. For a finished JPEG, you can judge the result by eye. For a layered PSD, your client also needs to be able to change the headline, swap a photo and keep the effects intact.",
    example:
      "The History wipe mod lets you drag a divider across the image. See how the colors changed without switching back and forth.",
    reference: {
      name: "Photoshop",
      label: "Adobe’s guide to the History panel", // i18n-ignore: English editorial edition only.
      src: "https://helpx-prod.scene7.com/is/image/HelpxProd/History-panel-in-Photoshop-showing-multiple-image-?$pjpeg$&jpegSize=200&wid=1275",
      url: "https://helpx.adobe.com/photoshop/desktop/get-started/set-up-toolbars-panels/manage-image-states.html",
      alt: "Photoshop’s History panel with Revert selected",
      caption: // i18n-ignore: English editorial edition only.
        "Photoshop’s History panel lists recent edits and lets you return to an earlier version of the image.",
    },
    modAlt: "History wipe divider through a color test image in PhotoCraft",
  },
  figma: {
    galleryPair: undefined,
    app: "figcraft",
    alt: "FigCraft with the Aural headphone storefront open and the Storefront frame in Layers",
    editor: {
      src: "/store-preview/samples/storefront-figma.webp",
      width: 2304,
      height: 1320,
      alt: "Aural storefront selected in Figma with product prices in the Layers panel",
    },
    canvas:
      "FigCraft puts the layer tree on the left and groups design settings and export controls on the right.",
    originalCanvas:
      "Figma lists individual layers on the left. Select a frame to see its size, position and fill on the right.",
    detail: {
      src: "/store-preview/apps/figcraft.webp",
      alt: "Three mobile travel screens side by side on the FigCraft canvas",
      caption: // i18n-ignore: English editorial edition only.
        "A single canvas can hold several screens at once. Here, three stages of a booking sit side by side.",
    },
    originalDetail: {
      src: "/store-preview/samples/rail-figma-editor.png",
      alt: "Figma’s SVG export settings beside the Fern Rail ticket",
      caption: // i18n-ignore: English editorial edition only.
        "Figma keeps the export options next to the selected design, including the choice to convert text to outlines.",
    },
    mod: "figcraft-compare-gaps",
    customize: "The design interface",
    overview:
      "Both editors show the same **1440 × 900 design**. The canvas sits between the layer list and the controls for the current selection.",
    summary: // i18n-ignore: English editorial edition only.
      "The choice often comes down to **how your team shares work**. A standalone prototype is handy when the client needs to present offline. A shared link is easier when the design changes between reviews.",
    example:
      "The Compare gaps mod flags the wider space between these cards. It’s useful when the row looks slightly off and you can’t tell why.",
    reference: {
      name: "Figma",
      label: "Figma’s guide to auto layout", // i18n-ignore: English editorial edition only.
      src: "https://help.figma.com/hc/article_attachments/31937315078679",
      url: "https://help.figma.com/hc/en-us/articles/5731482952599-Toggle-on-auto-layout-in-designs",
      alt: "Figma’s Auto layout controls beside a selected frame",
      caption: // i18n-ignore: English editorial edition only.
        "Select an auto layout frame and change the gap to adjust the spacing between its items together.",
    },
    modAlt: "Compare gaps marks the wider gap between cards in FigCraft",
  },
};

export function designComparison(slug: string) {
  return slug === "figma" || slug === "photoshop" ? guides[slug] : undefined;
}
