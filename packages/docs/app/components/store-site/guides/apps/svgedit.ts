import { clipSlide, svgeditCampground } from "../clips";
import { illustratorPerformance } from "../illustrator-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const svgedit: AppGuide = {
  id: "svgedit",
  name: "SVG-Edit",
  path: "/apps/reviews/svgedit/",
  title: "SVG-Edit review: A quick, free fix for SVG files in 2027",
  intro:
    "SVG-Edit lets you change an icon in your browser or edit its code directly. Even a small repair can mean **preserving every curve and shadow** around the part you change.",
  description:
    "SVG-Edit makes quick work of changing an icon or logo. See where it falls short for original illustrations, Illustrator files and print.",
  edition: "Reviewed December 2026",
  choice: "A free SVG editor for quick changes to icons and logos",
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
    },
    clipSlide(svgeditCampground),
  ],
  verdict: {
    intro:
      "SVG-Edit lets you change an icon in your browser or edit its code directly. Even a small repair can mean **preserving every curve and shadow** around the part you change.",
    good: [
      "**Recolor a single shape.** Open the SVG directly so you can change one part without touching the rest.",
      "**You can edit the code.** Paste a developer’s exact brand color into the SVG and apply the change to see the result.",
      "**Nothing to install and quick to save.** Even on a detailed 19,533-shape map, SVG-Edit recolored shapes and saved the SVG in a couple of seconds.",
    ],
    bad: [
      "**New artwork is harder.** You can’t cut shapes from one another, trace a photo automatically or keep several artboards in one file.",
      "**Export an SVG copy from Illustrator first.** SVG-Edit can’t open .ai files, and colors and shading can change when you return the SVG.",
      "**Long-term support is uncertain.** The maintainer announced in December 2026 that they’re looking for someone to take over, so think twice before building it into your business.",
    ],
  },
  headline: "How does SVG-Edit feel next to Illustrator?",
  body: "**Illustrator users will recognize the selection tools and color strip.** The controls change with the selected shape, though some icons take getting used to.",
  result:
    "Select a shape and pick a new color, and the rest of the icon stays as it was.",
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
    "several-artboards-in-one-file":
      "Illustrator supports multiple artboards in one file. SVG-Edit works on one canvas at a time.",
    "export-artwork":
      "SVG-Edit saves SVG and exports PNG or a flat PDF. Illustrator exports SVG and PDF; we haven’t confirmed PNG export in Illustrator.",
    "see-each-ink-before-printing":
      "Illustrator previews individual inks for print, such as spot colors. SVG-Edit has no ink-separation preview.",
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
    "**SVG-Edit handles small repairs** to shapes, curves, text, layers and gradients. Use VectorCraft or Illustrator if you need to cut one shape out of another, trace a picture or work on several artboards.",
  performance: illustratorPerformance.summary,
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
            "Its PDF is no substitute. It **holds a flat picture of the drawing**, with no PDF/X option.",
          ],
        },
        {
          app: "SVG with text in it",
          cells: [
            { status: "partial", text: "Depends on the font" },
            "If the font is missing, another one shows. For a logo, turn letters into outlines in Illustrator before exporting, and **keep a copy with live text**.",
          ],
        },
        {
          app: "Exported SVGs edited and returned to Illustrator",
          cells: [
            { status: "partial", text: "13 of 20 passed" },
            "Most failures involved colors or shading. One drawing already looked wrong before we edited it.",
          ],
        },
      ],
    },
    body: "**For print, use Illustrator or VectorCraft** because SVG-Edit’s PDF holds a flat picture.",
    evidence: {
      label: "The code SVG-Edit uses to open files",
      href: "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
    },
  },
  takeaway:
    "**Use SVG-Edit for occasional web SVG repairs** when you want to recolor a shape, fix a label or edit the markup directly in a browser.\n\n**Choose VectorCraft or Inkscape for new logos and multipage artwork**, because SVG-Edit can’t cut shapes out of one another, trace photos or export vector PDFs. Keep Illustrator for native .ai client files and print work.\n\nSVG-Edit’s maintainer announced in December 2026 that they’re looking for a successor, so avoid building a long-term workflow around it.",
  feedback:
    "Most comments cover older versions, which people found handy for occasional drawings. Some found the controls awkward, and one missed tools for combining shapes.",
  method: [
    [
      "Illustrator is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We used SVG-Edit 7.5.0. Illustrator exported 21 published drawings as SVG. We opened each SVG in SVG-Edit, checked that it looked right, changed one part, saved it, and checked whether it reopened in Illustrator without a repair prompt, with the edit in place, and looking right. One drawing had already failed, so we didn’t open it in Illustrator. We didn’t count differences that Illustrator’s own version of the SVG shows too. That decided two drawings. Two different AI models compared the pictures. Where they disagreed, another reader decided, using the same model as one of the first two. We left one drawing out because it is also part of another drawing in the set, leaving 20.",
    ],
  ],
  original: "illustrator",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "recolor-icon",
      heading: "Can SVG-Edit recolor an icon?",
      body: "**Yes, and it’s a good choice for one quick color change.** Open the SVG directly rather than importing it so individual pieces stay selectable, then click a shape and pick a color from the strip.\n\nIf you need to update the same solid color across a whole icon in Agent-Native, the optional Select matching paint mod selects every unlocked shape using that exact fill or stroke.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/campground-selection-svgedit.webp?v=1f28f24529",
          alt: "The green front tent selected in SVG-Edit 7.5.0 with the color palette along the bottom",
          width: 2048,
          height: 1280,
        },
      ],
    },
    {
      kind: "story",
      id: "ungroup-and-curves",
      heading: "Can you ungroup an imported drawing and adjust curves?",
      blocks: [
        {
          text: [
            "**Yes, you can ungroup shapes to edit a label or curve, but check the file afterward.** In SVG-Edit, the pen is called the Path tool, and right-clicking a group lets you ungroup elements to edit one piece.",
          ],
        },
        {
          text: [
            "In our return test, 13 of 20 Illustrator SVGs looked right after editing and reopening in Illustrator, though two came back with text split into extra pieces. Most failures involved colors or shading.",
          ],
        },
        {
          text: [
            "On SVG-Edit’s bug tracker, users also report imported artwork breaking or control points drifting after ungrouping, and curve handles shifting while zooming on Linux. Keep a backup of the original SVG before ungrouping complex art.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "edit-code",
      heading: "Can you edit the SVG code in SVG-Edit?",
      body: "**Yes, you can give a developer an SVG with the exact brand color.** Edit the fill value in the source and apply it to see the result.\n\nThe editor returns to 100% zoom afterwards. Use Fit to see the whole icon again.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/campground-source-svgedit.webp",
          alt: "SVG-Edit 7.5.0 showing the tent’s fill color in the code window below Apply Changes and Cancel",
          width: 2388,
          height: 1648,
        },
      ],
    },
    {
      kind: "story",
      id: "limits-and-print",
      heading: "Where does SVG-Edit stop for logos and print?",
      blocks: [
        {
          text: [
            "**Use SVG-Edit for single-canvas web fixes, not full brand or print jobs.** It can’t combine or cut shapes from one another, trace photos into vectors, reuse text styles or hold several artboards in one file.",
          ],
        },
        {
          text: [
            "Its PDF export wraps a flat pixel image instead of editable vectors, with no PDF/X or ink-separation preview for printers. On Linux, our test browser also blocked SVG-Edit’s Save As window.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "How do I edit one label when SVG-Edit selects the whole drawing?",
      "Right-click the group and choose **Ungroup Elements**. Then double-click the label to edit it.",
      "SVG-Edit’s tool and menu names",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
    ],
    [
      "Will my text look the same in SVG-Edit?",
      "**A missing font changes how the text looks.** Outlining logo lettering in Illustrator preserves the shapes, but keep a copy with live text so you can still edit it.",
      "Adobe on outlining text",
      "https://helpx.adobe.com/illustrator/desktop/design-with-text/edit-format-text/convert-type-to-outlines-and-set-anti-aliasing.html",
    ],
    [
      "Can SVG-Edit make a PDF for a printer?",
      "SVG-Edit puts **a flat picture of your drawing** inside the PDF, so edges can go soft when it’s enlarged. Ask your printer whether that works, or make the PDF in VectorCraft or Illustrator.",
      "SVG-Edit’s PDF code",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
    ],
    [
      "Is SVG-Edit good enough to design a logo?",
      "**Start in VectorCraft for logos that need one shape cut from another.** It’s free too, and SVG-Edit lacks that tool.",
      "SVG-Edit’s list of tools",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
    ],
    [
      "Can I recolor every shape with the same color at once?",
      "**Yes, with the optional Select matching paint mod in Agent-Native.** Pick one shape to select every other visible, unlocked shape that shares its exact solid fill or stroke color.",
      "Select matching paint mod",
      "/apps/mods/svgedit-select-matching-paint/",
    ],
  ],
};
