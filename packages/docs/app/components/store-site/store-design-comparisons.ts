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
        src: "/store-preview/samples/summit-photocraft.webp",
        alt: "PhotoCraft with the Summit mountain photo and its layers open",
      },
      original: {
        src: "/store-preview/samples/summit-photoshop.webp",
        alt: "Photoshop with the same Summit photo open and the Details layer selected",
      },
    },
    editor: {
      src: "/store-preview/samples/lake-photoshop.webp",
      width: 3110,
      height: 1952,
      alt: "Photoshop with the same alpine lake photograph open",
    },
    canvas:
      "PhotoCraft shows the blend mode beside each layer. You can see which layers use Overlay or Multiply without selecting them first.",
    originalCanvas:
      "In Photoshop, select a layer to see its blend mode and opacity above the layer list. The Properties panel also shows its size and position.",
    detail: {
      src: "/store-preview/samples/curves-photocraft.webp",
      alt: "A sunset in PhotoCraft with the Curves adjustment expanded",
      caption:
        "To brighten the waves without washing out the sky, lift the left side of the curve and keep the right side in place. PhotoCraft shows the curve above the layers.",
    },
    originalDetail: {
      src: "/store-preview/samples/curves-photoshop.webp",
      alt: "The same sunset in Photoshop with the Curves properties open",
      caption:
        "In Photoshop, the Curves adjustment has its own mask. Paint black on the mask over the sky to keep the adjustment on the water.",
    },
    mod: "photocraft-history-wipe",
    customize: "The editing interface",
    overview:
      "We opened **the same layered photo** in each editor. Look at the Layers panel on the right to see how each app shows blend modes and opacity.",
    summary:
      "The biggest difference is **what you need to deliver**. For a finished JPEG, you can judge the result by eye. For a layered PSD, your client also needs to be able to change the headline, swap a photo and keep the effects intact.",
    example:
      "The History wipe mod lets you drag a divider across the image. See how the colors changed without switching back and forth.",
    reference: {
      name: "Photoshop",
      label: "Adobe’s guide to the History panel",
      src: "https://helpx-prod.scene7.com/is/image/HelpxProd/History-panel-in-Photoshop-showing-multiple-image-?$pjpeg$&jpegSize=200&wid=1275",
      url: "https://helpx.adobe.com/photoshop/desktop/get-started/set-up-toolbars-panels/manage-image-states.html",
      alt: "Photoshop’s History panel with Revert selected",
      caption:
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
    alt: "FigCraft with an audio store design and the Layers panel open",
    editor: {
      src: "/store-preview/samples/storefront-figma.webp",
      width: 2304,
      height: 1320,
      alt: "Figma with the same audio store design selected and the layout controls visible",
    },
    canvas:
      "FigCraft groups the imported storefront under a single entry in Layers. Expand it to work on a smaller part of the page.",
    originalCanvas:
      "With the storefront selected, Figma shows its dimensions, position and colors in the right sidebar.",
    detail: {
      src: "/store-preview/apps/figcraft.webp",
      alt: "Three mobile travel screens side by side on the FigCraft canvas",
      caption:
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
      "We imported **the same storefront SVG** in both editors. The layout will feel familiar if you use Figma. Layers sit on the left and the controls for your selection sit on the right.",
    summary:
      "The choice often comes down to **how your team shares work**. A standalone prototype is handy when the client needs to present offline. A shared link is easier when the design changes between reviews.",
    example:
      "The Compare gaps mod flags the wider space between these cards. It’s useful when the row looks slightly off and you can’t tell why.",
    reference: {
      name: "Figma",
      label: "Figma’s guide to auto layout",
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
