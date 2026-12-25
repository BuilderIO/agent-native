import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const svgedit: AppGuide = {
  id: "svgedit",
  name: "SVG-Edit",
  path: "/apps/reviews/svgedit/",
  title: "SVG-Edit review: A quick, free fix for SVG files in 2027",
  description:
    "SVG-Edit is a small, free SVG editor in your browser for quick repairs to an icon or logo. New artwork, .ai files and print are where bigger editors differ.",
  edition: "Tested December 2026 · SVG-Edit 7.5.0",
  choice: "A small, free SVG editor that runs in your browser",
  reason:
    "Open an icon in your browser and put a wrong color right. There’s nothing to install and no account to make.",
  window: {
    src: "/store-preview/apps/svgedit.webp",
    alt: "A poster of a sailboat at sunset in SVG-Edit",
    width: 2560,
    height: 1600,
  },
  slides: [
    {
      src: "/store-preview/apps/svgedit.webp",
      alt: "A poster of a sailboat at sunset in SVG-Edit",
      width: 2560,
      height: 1600,
      credit: {
        text: "Our Tidal poster in SVG-Edit. Screenshot and artwork by Agent-Native.",
      },
    },
  ],
  verdict: {
    intro:
      "SVG-Edit is a free editor that runs in your browser and changes SVG files, the kind often used for icons and logos on websites. **It’s made for small repairs**: a wrong color, a wobbly curve, a typo. You’ll learn it quickly, but you’ll also reach the end of it quickly.",
    good: [
      "**Recoloring an icon is two clicks.** In SVG-Edit 7.5.0 we clicked the front tent in a National Park Service campground icon and chose green from the strip along the bottom. The two lines behind it stayed black. Use Open for this.",
      "**The code is one button away.** Press SVG at the top, change a number or a color, choose Apply Changes and look at the result. If a developer has given you an exact brand color, you can paste it straight in.",
    ],
    bad: [
      "**It’s the wrong place to start a logo.** You can’t cut one shape out of another, turn a picture into shapes or keep several artboards in a file. Its PDFs hold a flat picture of the drawing too, so print work belongs in Illustrator or VectorCraft.",
      "**Illustrator files need an extra step.** You have to export an SVG first, because SVG-Edit can’t open .ai.",
      "**Nobody knows who’ll look after it next.** The maintainer said in December 2026 that they’re stepping down and would like someone to take over. That doesn’t matter much for a quick fix. It does if you’re building it into your own website or business.",
    ],
  },
  headline: "How does SVG-Edit feel next to Illustrator?",
  body: "Small, plain and quick to learn. SVG-Edit has one column of tools, a strip of colors and settings that change with whatever you click. **To recolor an icon, click a shape and pick a color from the strip.** Its look is dated, and a few buttons only make sense after you've tried them.",
  result:
    "We opened a National Park Service campground icon and changed the color of one tent.",
  snag: "SVG-Edit can’t open .ai files. Ask for an SVG copy if someone sends you an Illustrator drawing.",
  comparison: "Features",
  notes: {
    "open-ai-files": "SVG-Edit needs an SVG copy of an .ai drawing.",
    "save-an-ai-file-someone-else-can-edit":
      "SVG-Edit saves SVG and exports PNG or a flat PDF. It can’t save .ai.",
    "combine-and-cut-shapes":
      "You can group shapes, but you can’t cut one out of another.",
    "gradient-mesh":
      "SVG-Edit has linear and radial gradients. It can’t shade a surface with a mesh.",
    "turn-a-picture-into-vector-shapes":
      "SVG-Edit has no automatic tracing tool. Draw the outline with the Path tool instead.",
    "text-styles-you-can-reuse":
      "Format each piece of text separately in SVG-Edit.",
    "see-each-ink-before-printing":
      "Useful for premixed inks, called spot colors, and for catching text that would print in the wrong ink.",
    "pdf-x-files-for-printers":
      "SVG-Edit puts a flat picture in a PDF and has no PDF/X option.",
    "3d-shapes": "SVG-Edit has no tool for making 3D shapes.",
    "draw-from-a-written-description":
      "SVG-Edit has no built-in tool for drawing from a text prompt.",
    "share-a-link-for-comments":
      "Send a copy for comments. SVG-Edit has no built-in review links.",
    "edit-svg-files":
      "In SVG-Edit, we ungrouped a diagram to change a label in an unsaved copy.",
    "draw-and-reshape-curves": "In SVG-Edit the pen is called the Path tool.",
    gradients: "SVG-Edit offers linear and radial gradients.",
  },
  tradeoff:
    "SVG-Edit covers shapes, curves, text, layers and gradients. It can't cut one shape out of another, trace a picture or work on several artboards. For a new logo, use VectorCraft or Illustrator.",
  performance:
    "**VectorCraft was faster at opening the map and at saving it. Turning one island black took similar times.** Opening the map took VectorCraft 3.5 seconds and SVG-Edit 4.6. Turning one island black took VectorCraft 1.1 seconds and SVG-Edit 1.3. Saving the map as an SVG took 1.7 and 2.3 seconds. Both ran in Chrome.",
  compatibility: {
    heading: "Can SVG-Edit open an Illustrator file?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Ask for an SVG copy first, and keep the original with its live text.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Illustrator file (.ai) in",
          cells: [
            { status: "missing", text: "Cannot open .ai" },
            "Export an SVG from Illustrator first.",
          ],
        },
        {
          app: "Edited drawing back out as .ai",
          cells: [
            { status: "missing", text: "Can’t save .ai" },
            "Its PDF is no substitute. It holds a flat picture of the drawing, with no PDF/X option.",
          ],
        },
        {
          app: "SVG with text in it",
          cells: [
            { status: "partial", text: "Depends on the font" },
            "If the font is missing, another one shows. For a logo, turn letters into outlines in Illustrator before exporting, and keep a copy with live text.",
          ],
        },
        {
          app: "Exported SVGs edited and returned to Illustrator",
          cells: [
            { status: "partial", text: "13 of 20 passed" },
            "In our test on exported SVGs, most failures were wrong colors or shading. One drawing had already failed before we edited it.",
          ],
        },
      ],
    },
    body: "For print, start somewhere else.",
    evidence: {
      label: "The code SVG-Edit uses to open files",
      href: "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
    },
  },
  takeaway:
    "**Use SVG-Edit for the odd repair: a color, a curve, a word in an icon.** Its maintainer is stepping down and looking for someone to take over, so don't build a business on it. Pick VectorCraft for new artwork you'll keep working on, and stay with Illustrator for client files and print.",
  feedback:
    "Most of the opinions we found on SVG-Edit are about older versions. People call it handy for the occasional drawing. Some find it awkward to use, and one missed tools for combining shapes.",
  method: [
    [
      "Illustrator sets the standard for its own files, so we didn’t measure its A for compatibility.",
    ],
    [
      "For the file test, Illustrator exported 21 published drawings as SVG. We opened each SVG in SVG-Edit, checked that it looked right, changed one part, saved it, and checked whether it reopened in Illustrator without a repair prompt, with the edit in place, and looking right. One drawing had already failed, so we didn’t open it in Illustrator. We didn’t count differences that Illustrator’s own version of the SVG shows too. That decided two drawings. Two different AI models compared the pictures. Where they disagreed, another reader decided, using the same model as one of the first two. We left one drawing out because it is also part of another drawing in the set, leaving 20.",
    ],
  ],
  original: "illustrator",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "recolor-icon",
      heading: "Can SVG-Edit recolor an icon?",
      body: "Yes, and it's the best reason to use it. Click a part, then click a color along the bottom. **Use Open for your file, not Import.**",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/campground-selection-svgedit.webp?v=1f28f24529",
          alt: "The green front tent selected in SVG-Edit 7.5.0 with the color palette along the bottom",
          width: 2048,
          height: 1280,
        },
      ],
      credit: [
        "Icon: ",
        {
          text: "U.S. National Park Service",
          href: "https://github.com/nationalparkservice/symbol-library",
        },
        " (public domain). We changed the tent colors in SVG-Edit.",
      ],
    },
    {
      kind: "images",
      id: "edit-code",
      heading: "Can you edit the SVG code in SVG-Edit?",
      body: "Yes. We clicked SVG at the top and changed the green fill from #3f7f00 to #00775a. **Apply Changes turned the front tent teal.** The view went back to 100%, so we chose Fit to see the whole icon again.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/campground-source-svgedit.webp",
          alt: "SVG-Edit 7.5.0 showing the tent’s fill color in the code window below Apply Changes and Cancel",
          width: 2388,
          height: 1648,
        },
      ],
      credit: [
        "Icon: ",
        {
          text: "U.S. National Park Service",
          href: "https://github.com/nationalparkservice/symbol-library",
        },
        " (public domain). We changed the tent colors in SVG-Edit.",
      ],
    },
  ],
  questions: [
    [
      "How do I edit one label when SVG-Edit selects the whole drawing?",
      "Right-click the group and choose Ungroup Elements. Then double-click the label to edit it. In an unsaved copy of a diagram, we changed “allocatable” to “available” this way.",
      "SVG-Edit’s tool and menu names",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
    ],
    [
      "Will my text look the same in SVG-Edit?",
      "It depends on the font. If it isn’t there, you’ll see another one. For a logo, turn the letters into outlines in Illustrator before you save the SVG. You won’t be able to retype them, so keep a copy with live text.",
      "Adobe on outlining text",
      "https://helpx.adobe.com/illustrator/desktop/design-with-text/edit-format-text/convert-type-to-outlines-and-set-anti-aliasing.html",
    ],
    [
      "Can SVG-Edit make a PDF for a printer?",
      "SVG-Edit puts a flat picture of your drawing inside the PDF, so edges can go soft when it’s enlarged. Ask your printer whether that works, or make the PDF in VectorCraft or Illustrator.",
      "SVG-Edit’s PDF code",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
    ],
    [
      "Is SVG-Edit good enough to design a logo?",
      "No, not from scratch. You can’t cut one shape out of another, and most logos need that sooner or later. It’s better for fixing a logo you already have. VectorCraft is free too and has the tools.",
      "SVG-Edit’s list of tools",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
    ],
  ],
};
