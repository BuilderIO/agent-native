// English editorial content, like the listing features. Localized guides retain
// their own recommendation and trial until a matching edition is available.
const guides = {
  photoshop: {
    app: "photocraft",
    alt: "The Bug Nebula in PhotoCraft with the red adjustment hidden",
    galleryPair: {
      app: {
        src: "/store-preview/guides/photocraft/photocraft-brush.webp",
        alt: "Loops with visible corners above a smooth wave in PhotoCraft",
      },
      original: {
        src: "/store-preview/guides/photocraft/photoshop-brush.webp",
        alt: "Smooth loops above a soft wave in Photoshop",
      },
    },
    editor: {
      src: "/store-preview/guides/photocraft/photoshop-color-off.webp",
      width: 2000,
      height: 1250,
      alt: "The same Bug Nebula edit in Photoshop",
    },
    canvas:
      "A hard brush left corners in the loops we drew quickly. With a soft brush the stroke looked smooth.",
    originalCanvas:
      "Photoshop kept the loops smooth even when we drew quickly with a small hard brush.",
    detail: {
      src: "/store-preview/guides/photocraft/photocraft-cutout.webp",
      alt: "An owl with much of its background still visible in PhotoCraft",
      caption: // i18n-ignore: English editorial edition only.
        "One click left much of the background around the owl. Drawing a box helped, but we still had to clean up the edges.",
    },
    originalDetail: {
      src: "/store-preview/guides/photocraft/photoshop-cutout.webp",
      alt: "An owl cut out against transparency in Photoshop",
      caption: // i18n-ignore: English editorial edition only.
        "Photoshop separated the owl from the background in one click and kept the fine feathers around its face.",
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
