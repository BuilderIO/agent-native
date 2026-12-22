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
        src: "/store-preview/samples/curves-photoshop-window.webp",
        alt: "The same sunset in Photoshop with the Curves properties open",
      },
    },
    editor: {
      src: "/store-preview/samples/lake-photoshop-window.webp",
      width: 3110,
      height: 1952,
      alt: "Photoshop with the same alpine lake photograph open",
    },
    canvas:
      "The Curves adjustment sits just above the layers, so you can see which part of the picture you’re changing.",
    originalCanvas:
      "Photoshop gives Curves its own panel, with the image and adjustment layers visible alongside it.",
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
      "Both editors borrow Photoshop’s layout. PhotoCraft goes further. Even the way you move between a layer and its mask feels familiar. Compositor gives the picture more space and keeps the controls for the current tool above the canvas. You’ll feel the difference most when you’re juggling several adjustments at once.",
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
    alt: "Night Drive music player selected on the FigCraft canvas",
    editor: {
      src: "/store-preview/samples/night-drive-figma.webp",
      width: 2304,
      height: 1376,
      alt: "Night Drive music player inside the Hello frame in Figma",
    },
    canvas:
      "FigCraft shows the selected player on the canvas. The layer list is on the left and export controls are on the right.",
    originalCanvas:
      "Figma shows the player inside a larger design. Expand a frame in the Layers panel to see its contents.",
    detail: {
      src: "/store-preview/apps/figcraft.webp",
      alt: "Three hiking app screens on the FigCraft canvas",
      caption: // i18n-ignore: English editorial edition only.
        "Compare the light and dark trail lists beside a route detail screen.",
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
      "Both editors show the **Night Drive music player**. FigCraft zooms in on the player. Figma shows it within the surrounding page.",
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

export const openPencilSlides = [
  {
    src: "/store-preview/apps/openpencil.webp",
    alt: "Lumen music player, library and settings screens in OpenPencil",
    caption: // i18n-ignore: English editorial edition only.
      "The canvas shows light and dark versions of the music app. Select the album cover to see its size and position.",
  },
  {
    src: "/store-preview/apps/openpencil-3.webp",
    alt: "Button styles and their Markdown specification in OpenPencil",
    caption: // i18n-ignore: English editorial edition only.
      "The button guide pairs a rendered example with Markdown for its labels, colors and corner radius.",
  },
  {
    src: "/store-preview/apps/openpencil-2.webp",
    alt: "Lisbon trip card with a booking button beside OpenPencil’s chat panel",
    caption: // i18n-ignore: English editorial edition only.
      "The chat panel shows the request for a trip card and offers to undo the change.",
  },
];

export function designComparison(slug: string) {
  return slug === "figma" || slug === "photoshop" ? guides[slug] : undefined;
}

type WorkspaceSlide = {
  src: string;
  alt: string;
  caption: string;
  source?: string;
};
export const photoshopWorkspace = guides.photoshop;
export const compositorSlides: [WorkspaceSlide, ...WorkspaceSlide[]] = [
  {
    src: "/store-preview/samples/riviera-compositor.webp",
    alt: "Riviera travel poster imported with five separate layers in Compositor",
    caption: // i18n-ignore: Screenshot caption for the English review.
      "All five layers remain separate. The sun can slide behind the hills without moving the lettering or the coast.",
  },
  {
    src: "/store-preview/samples/riviera-compositor-sun.webp",
    alt: "Compositor with the sun moved to the left behind the Riviera coastline",
    caption: "With the sun selected, the handles outline just that layer.", // i18n-ignore: Screenshot caption for the English review.
  },
  {
    src: "/store-preview/samples/compositor-portrait.webp",
    alt: "A portrait in Compositor with Levels and Curves above the photo",
    caption: // i18n-ignore: Screenshot caption for the English review.
      "Compositor keeps the tools and layer stack in view and gives the rest of the window to the photo.",
    source: "https://github.com/robbietilton/Compositor/blob/v1.9.5/README.md",
  },
];
