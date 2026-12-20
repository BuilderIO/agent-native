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
      "Lift the left side of the curve to brighten the waves. PhotoCraft shows a histogram behind the curve so you can see how much of the photo sits in shadow.",
    originalCanvas:
      "In Photoshop, the Curves adjustment has its own mask. Paint black on the mask over the sky to keep the adjustment on the water.",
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
      "How would you **brighten the waves without washing out the sunset**? Both editors put the Curves controls above the Layers panel, so you can adjust the light and choose where the change applies.",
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
        "Select an earlier state in the History panel to see the whole image at that point. Select the latest state to return to your edit.",
    },
    modAlt: "History wipe divider through a color test image in PhotoCraft",
  },
  figma: {
    galleryPair: undefined,
    app: "figcraft",
    relatedMods: [
      "figcraft-simulate-colorblindness",
      "figcraft-stress-test-text",
      "openpencil-remap-fonts",
      "openpencil-spacing-guides",
    ],
    alt: "FigCraft showing the Night Drive music player with its Hero frame in the Layers panel",
    editor: {
      src: "/store-preview/samples/night-drive-figma.webp",
      width: 2304,
      height: 1376,
      alt: "The same Night Drive player on the Figma canvas with the Layers panel open",
    },
    canvas:
      "FigCraft fits the player to the canvas. Expand Hero in the Layers panel to find the artwork, song title and playback controls.",
    originalCanvas:
      "Figma keeps the instructions above the player in the same section. Select Hero in the Layers panel to work on the player on its own.",
    detail: {
      src: "/store-preview/apps/figcraft.webp",
      alt: "Three mobile travel screens side by side on the FigCraft canvas",
      caption: // i18n-ignore: English editorial edition only.
        "Keep related screens side by side to compare the same elements at different stages of a booking.",
    },
    originalDetail: {
      src: "/store-preview/samples/rail-figma-editor.png",
      alt: "Figma’s SVG export settings beside the Fern Rail ticket",
      caption:
        "Figma’s SVG export options let you choose whether to outline text. Clear Outline text if someone needs to edit the route in another app.",
    },
    mod: "figcraft-compare-gaps",
    customize: "The design interface",
    overview:
      "We opened **the same music player design** from OpenPencil’s public demo in both editors. Look for the Hero frame in the Layers panel on the left.",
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
