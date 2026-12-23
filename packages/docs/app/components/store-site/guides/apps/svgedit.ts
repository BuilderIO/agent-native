import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const svgedit: AppGuide = {
  id: "svgedit",
  name: "SVG-Edit",
  path: "/apps/reviews/svgedit/",
  title: "SVG-Edit review: A quick, free fix for SVG files in 2027",
  description:
    "SVG-Edit suits small fixes to an icon or logo, such as a color, a curve or a typo. Use VectorCraft or Illustrator for new artwork, .ai files and print.",
  edition: "Tested December 2026 · SVG-Edit 7.5.0",
  choice: "A small, free SVG editor that runs in your browser",
  reason:
    "SVG-Edit is all you need to put a wrong color right. Open it in your browser, fix the icon and save. There's nothing to install and no account to make.",
  window: {
    src: "/store-preview/guides/illustrator/denali-map-window-svgedit.webp",
    width: 2200,
    height: 1375,
    alt: "A map of the Denali visitor area open in SVG-Edit, with a short column of tools on the left and colors along the bottom",
  },
  slides: [
    {
      src: "/store-preview/guides/illustrator/icon-svgedit.webp",
      alt: "A campground icon in SVG-Edit with its three tents in different greens",
      caption: "Click a tent in SVG-Edit, then a color along the bottom.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Icon: U.S. National Park Service (public domain)",
        href: "https://github.com/nationalparkservice/symbol-library",
      },
    },
    {
      src: "/store-preview/guides/illustrator/code-svgedit.webp",
      alt: "The code of the campground icon open in SVG-Edit",
      caption:
        "SVG-Edit also shows the code behind the icon, and you can type changes into it.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Icon: U.S. National Park Service (public domain)",
        href: "https://github.com/nationalparkservice/symbol-library",
      },
    },
    {
      src: "/store-preview/guides/illustrator/denali-map-window-svgedit.webp",
      alt: "A map of the Denali visitor area open in SVG-Edit",
      caption:
        "A park map in SVG-Edit, with tools down the left and colors along the bottom.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service (public domain)",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/text-svgedit.webp",
      alt: "The Denali Visitor Center label selected in SVG-Edit",
      caption:
        "Once a label is ungrouped in SVG-Edit, you can click it and change its size at the top or its color at the bottom.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service (public domain)",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/layers-svgedit.webp",
      alt: "SVG-Edit's Layers panel open beside the Denali map",
      caption:
        "SVG-Edit's Layers panel opens on the right, beside your drawing.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service (public domain)",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
  ],
  verdict: {
    intro:
      "SVG-Edit is a free editor that runs in your browser and changes SVG files, the kind often used for icons and logos on websites. **It’s made for small repairs**: a wrong color, a wobbly curve, a typo. You’ll learn it quickly, but you’ll also reach the end of it quickly.",
    good: [
      "**Recolor an icon in two clicks.** Select a tent in the campground icon, then choose a green from the strip along the bottom. Use Open for this. One person found that a drawing they brought in with Import couldn’t be recolored.",
      "**You can correct a word where it sits.** If the lettering is still text, double-click it and type. If the whole group is selected, choose Ungroup first.",
      "**The code is one button away.** Press SVG at the top, change a number or a color, choose Apply Changes and look at the result. If a developer has given you an exact brand color, you can paste it straight in.",
    ],
    bad: [
      "**Complex logos are harder to draw.** You can’t cut one shape out of another, turn a picture into shapes or keep several artboards in a file. Its PDFs hold a flat picture of the drawing too, so print work belongs in Illustrator or VectorCraft.",
      "**Ask for an SVG copy.** SVG-Edit can’t read or save .ai files. Keep Illustrator if the client needs an editable .ai file back.",
      "**Nobody knows who’ll look after it next.** The maintainer said in December 2026 that they’re stepping down and would like someone to take over. That doesn’t matter much for a quick fix. It does if you’re building it into your own website or business.",
    ],
  },
  headline: "How does SVG-Edit feel next to Illustrator?",
  body: "Small, plain and quick to learn. SVG-Edit has one column of tools, a strip of colors and settings that change with whatever you click. **To recolor an icon, click a shape and pick a color from the strip.** Its look is dated, and a few buttons only make sense after you've tried them.",
  result:
    "Select a shape to change its color, or use the SVG button to type an exact color code.",
  snag: "If a click selects several labels together, choose Ungroup before you edit one.",
  comparison: "Features",
  notes: {
    "open-ai-files": "SVG-Edit needs an SVG copy of an .ai drawing.",
    "save-an-ai-file-someone-else-can-edit":
      "SVG-Edit saves SVG and exports PNG or a flat PDF. It can’t save .ai.",
    "combine-and-cut-shapes":
      "You can group shapes, but you can’t cut one out of another.",
    "gradient-mesh":
      "SVG-Edit has linear and radial gradients only. You can’t shade a surface with a mesh.",
    "turn-a-picture-into-vector-shapes":
      "SVG-Edit has no automatic tracing tool. Draw the outline with the Path tool instead.",
    "text-styles-you-can-reuse":
      "Format each piece of text separately in SVG-Edit.",
    "see-each-ink-before-printing":
      "SVG-Edit can’t show individual printing inks.",
    "pdf-x-files-for-printers":
      "SVG-Edit puts a flat picture in a PDF and has no PDF/X option.",
    "3d-shapes": "SVG-Edit has no tool for making 3D shapes.",
    "draw-from-a-written-description":
      "SVG-Edit has no built-in tool for drawing from a text prompt.",
    "share-a-link-for-comments":
      "Send a copy for comments. SVG-Edit has no built-in review links.",
    "edit-svg-files":
      "Change a shape on the canvas or edit its SVG code directly.",
    gradients: "SVG-Edit offers both linear and radial gradients.",
  },
  tradeoff:
    "SVG-Edit covers shapes, curves, text, layers and gradients. It can't cut one shape out of another, trace a picture or work on several artboards. For a new logo, use VectorCraft or Illustrator.",
  compatibility: {
    heading: "Can SVG-Edit open an Illustrator file?",
    body: "SVG-Edit can’t open .ai files. **Ask for an SVG with editable text** if you need to correct the wording. For a logo where the lettering must stay fixed, ask for a copy with the letters drawn as shapes.",
    evidence: {
      label: "The code SVG-Edit uses to open files",
      href: "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
    },
  },
  takeaway:
    "**Use SVG-Edit for the odd repair: a color, a curve, a word in an icon.** Its maintainer is stepping down and looking for someone to take over, so don't build a business on it. Pick VectorCraft for new artwork you'll keep working on, and stay with Illustrator for client files and print.",
  feedback:
    "Older comments praise SVG-Edit for occasional drawings. One person found the controls awkward.",
  method: [
    [
      "We used SVG-Edit 7.5.0 locally in a browser to recolor an SVG icon, edit its code and change text. We checked the other features against the project’s source code and documentation.",
    ],
  ],
  original: "illustrator",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "recolor-icon",
      heading: "Can SVG-Edit recolor an icon?",
      body: "Yes, and it's the best reason to use it. Click a part, then click a color along the bottom. **Use Open for your file, not Import.** One person found that imported drawings couldn't be recolored.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/icon-svgedit.webp",
          alt: "A campground icon in SVG-Edit with one tent selected and the colors along the bottom",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Icon: ",
        {
          text: "U.S. National Park Service (public domain)",
          href: "https://github.com/nationalparkservice/symbol-library",
        },
      ],
    },
    {
      kind: "images",
      id: "edit-code",
      heading: "Can you edit the SVG code in SVG-Edit?",
      body: "Yes. Press the SVG button at the top, change the code and choose Apply Changes. **The drawing on the page changes to match**, so it's handy for an exact brand color or size.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/code-svgedit.webp",
          alt: "The code window in SVG-Edit with Apply Changes and Cancel buttons",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Icon: ",
        {
          text: "U.S. National Park Service (public domain)",
          href: "https://github.com/nationalparkservice/symbol-library",
        },
      ],
    },
    {
      kind: "images",
      id: "change-label",
      heading: "Can SVG-Edit fix a typo?",
      body: "Yes, if the words are still text. Double-click them and type. If a whole group gets selected instead, as on this map, choose Ungroup first. **Check the lettering afterwards.** If the original font isn't on your computer, SVG-Edit shows another one.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/text-svgedit.webp",
          alt: "The words Denali Visitor Center selected in SVG-Edit, with font and size controls above",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Map: ",
        {
          text: "U.S. National Park Service (public domain)",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      ],
    },
    {
      kind: "images",
      id: "big-drawing",
      heading: "Can you use layers as separate artboards?",
      body: "No. The Layers panel on the right shows one layer here. You can add layers to organize objects, but **they all share one canvas**. For separate layouts, use separate SVG files.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/layers-svgedit.webp",
          alt: "The Layers panel beside the Denali map in SVG-Edit",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Map: ",
        {
          text: "U.S. National Park Service (public domain)",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      ],
    },
  ],
  questions: [
    [
      "Can SVG-Edit open an .ai file?",
      "No. Ask for an SVG copy before you start. Keep the .ai original for anyone who needs to edit it in Illustrator.",
      "SVG-Edit’s file tools",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
    ],
    [
      "Who will maintain SVG-Edit?",
      "In December 2026 the maintainer asked for someone to take over. Check the project’s announcement for updates before building it into your website.",
      "The maintainer’s announcement",
      "https://github.com/SVG-Edit/svgedit/issues/1122",
    ],
    [
      "Where do I change the size and color of a label in SVG-Edit?",
      "Select the text and use the size control at the top. Pick a color along the bottom. If you select several labels together, choose Ungroup first.",
      "SVG-Edit’s text tools",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
    ],
    [
      "Can SVG-Edit make a PDF for a printer?",
      "Ask what the printer needs. SVG-Edit’s PDF holds a flat picture of your drawing, so edges can go soft when it’s enlarged. Send the SVG, or make the PDF in VectorCraft or Illustrator.",
      "SVG-Edit’s PDF code",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
    ],
    [
      "Is SVG-Edit good enough to design a logo?",
      "For simple shapes, yes. If you need to cut one shape out of another, SVG-Edit lacks that tool. It’s better for fixing a logo you already have. VectorCraft is free too and has the tools.",
      "SVG-Edit’s list of tools",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
    ],
  ],
};
