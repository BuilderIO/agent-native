import {
  clipSlide,
  vectorcraftLogoClip,
  vectorcraftPrintAndType,
} from "../clips";
import { illustratorPerformance } from "../illustrator-performance";
import type { AppGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vectorcraft: AppGuide = {
  id: "vectorcraft",
  name: "VectorCraft",
  path: "/apps/reviews/vectorcraft/",
  quickTake:
    "Try **VectorCraft** for original SVG artwork. Keep the Illustrator file handy for clients who need editable effects.",
  title: "VectorCraft review: Can it replace Illustrator in 2027?",
  intro:
    "After you build a logo or poster here, **how much of the drawing stays editable** when a client opens it in Illustrator, and is an alpha steady enough for paid work?",
  description:
    "VectorCraft is a free, open-source drawing app with Illustrator’s layout, tools and shortcuts for logos, icons, posters and maps. Its makers say it opens many .ai files, but layers and live effects may not survive saving back to .ai.",
  edition: "Reviewed December 2026 · Alpha",
  choice: "A free, open-source alternative to Adobe Illustrator",
  reason:
    "VectorCraft puts the tools, panels and shortcuts where an Illustrator user expects them, and it opens many .ai files.",
  window: {
    src: "/store-preview/guides/illustrator/vectorcraft-sail-clip.webp",
    alt: "A sailboat drawing in VectorCraft, with anchor points on the green sail and panels on the right",
    width: 1280,
    height: 800,
  },
  slides: [
    clipSlide(vectorcraftLogoClip),
    {
      src: "/store-preview/apps/vectorcraft.webp",
      alt: "The Neon Drive poster in VectorCraft with the title selected",
      width: 2240,
      height: 1400,
      credit: works.neonDrive,
    },
  ],
  verdict: {
    intro:
      "**VectorCraft** opens Illustrator artwork, but saving it back can lose layers your client needs to edit.",
    good: [
      "**We could edit an Illustrator drawing directly.** We opened the original .ai file, moved one hut and undid the move.",
      "**You can trace a photo into editable shapes.** You can also keep two designs in one file and export each separately.",
      "**You can clear a busy drawing out of your way.** Switch off a layer to hide a whole scene, or a group to hide a single object.",
    ],
    bad: [
      "**Brushes, layers and effects can flatten or drop.** The makers warn that brushes and effects can turn into plain shapes on import, and saving back to .ai can lose layers and effects.",
      "**Crashes and tablet bugs are reported.** Users report crashes, missed clicks and strokes that ignore pen pressure.",
      "**Text and exports still show alpha bugs.** Users report missing variable-font sliders, pasted Illustrator text splitting into lines, uneven strokes in PDFs and pink boxes behind missing fonts in SVGs.",
    ],
  },
  headline: "How does VectorCraft feel next to Illustrator?",
  body: "**You can start drawing without relearning where everything is.** Illustrator users will recognize many of the tools and panels in VectorCraft.",
  result:
    "You can drag a single point to reshape a curve, and preview one ink at a time before a print job. We haven’t printed from VectorCraft.",
  snag: "VectorCraft’s makers call it an alpha and estimate it’s about 70% ready for professional work. The first release was in October 2026.",
  comparison: "Features",
  notes: {
    "open-ai-files":
      "We could move a group in the .ai drawing we tried. VectorCraft left one brush out of the Brushes panel.",
    "save-an-ai-file-someone-else-can-edit":
      "Layers and live effects can change when you save as .ai.",
    "combine-and-cut-shapes":
      "Use Pathfinder to join shapes or cut one out of another.",
    "several-artboards-in-one-file":
      "Both artboards survived reopening. Each PNG and SVG contained only the shape on its own artboard.",
    "turn-a-picture-into-vector-shapes":
      "Use Image Trace, then choose Expand to edit individual shapes.",
    "text-styles-you-can-reuse":
      "Change a text style once to update every heading that uses it.",
    "export-artwork": "Both apps can save SVG, PNG and PDF files.",
    "see-each-ink-before-printing":
      "Both preview individual inks before printing. In VectorCraft’s Separations Preview, cyan appears in shades of gray; we haven’t printed from it.",
    "pdf-x-files-for-printers":
      "VectorCraft supports PDF/X. Ask your printer which version to use.",
    "gradient-mesh":
      "Both support gradient meshes. Keep the VectorCraft file if you want to keep the mesh. It retained the point colors and positions when we reopened it. The SVG used 113 colored polygons instead.",
    "3d-shapes":
      "VectorCraft can shade 3D shapes, but its lighting and surface textures are limited.",
    "draw-from-a-written-description":
      "VectorCraft has no built-in tool for drawing from a text prompt.",
    "share-a-link-for-comments":
      "Send a PDF for comments. VectorCraft has no built-in review links.",
    "edit-svg-files":
      "VectorCraft can hide one group in an SVG and leave the rest of the drawing visible.",
    "draw-and-reshape-curves":
      "Move one point with Direct Selection and the curve next to it follows.",
    gradients: "VectorCraft offers linear and radial gradients.",
  },
  tradeoff:
    "**You can draw a whole set of logos in one file** with multiple artboards, gradient mesh and image tracing. VectorCraft has no client review links and can’t draw from a written description.",
  performance: illustratorPerformance.summary,
  compatibility: {
    heading: "Will your Illustrator files open in VectorCraft?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Brushes and effects can flatten into plain shapes.** Even SVGs can pick up pink boxes behind text when you reopen them in Illustrator.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Illustrator file (.ai)",
          cells: [
            { status: "partial", text: "One file opened" },
            "We could move one hut as a group. VectorCraft reported that it left one brush out of the Brushes panel.",
          ],
        },
        {
          app: "VectorCraft file saved back as .ai",
          cells: [
            { status: "partial", text: "Layers/effects may change" },
            "**Layers and live effects can change** when you save as .ai.",
          ],
        },
        {
          app: "Exported SVG edited in VectorCraft, reopened in Illustrator",
          cells: [
            { status: "partial", text: "11 of 20 passed" },
            "Eight drawings failed and one was hard to judge. The most common problems were **pink boxes behind text** and fine lines across solid areas on maps.",
          ],
        },
      ],
    },
    body: "**Keep the original .ai file if you need its layers and live effects.** Saving back to .ai can change both.",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Pick VectorCraft for your own logos, icons and posters if you can deliver a PDF or SVG.** Its tools and shortcuts feel close to Illustrator, and it matched Illustrator’s opening speed on a large map while saving SVGs faster.\n\n**Keep Illustrator for editable .ai files, variable-font controls or daily tablet work.** VectorCraft is still an alpha with reported crashes, uneven PDF strokes and SVG font bugs.\n\nIf you want a mature free SVG editor with multipage support, Inkscape is another option.",
  feedback:
    "Early users like how close VectorCraft feels to Illustrator. On its public bug list, people report crashes and pen strokes that don’t register.",
  method: [
    [
      "Illustrator is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "We tried Image Trace with 16 colors and Expand on a 2,000-pixel-wide butterfly image in VectorCraft 0.25.3 for the web. In an SVG, we moved one point with Direct Selection and the adjoining curve moved with it. In Separations Preview, we could view just the cyan ink in shades of gray. We didn’t print the drawing. We read the MCP server source without running it. In a separate test in headless Chromium, we saved a circle and a rectangle on different artboards and reopened the file in a fresh session. We exported each artboard as a PNG and an SVG. In this CMYK document, some swatches looked blue in the picker but gave us other colors in the saved file and exports. In headless Chrome we used Object > Create Gradient Mesh on a rectangle, set three rows and three columns, changed the colors of three points and moved the center point. We reopened the project in a fresh session and checked the mesh and its colors. The exported SVG contained 113 polygons and no gradient mesh.\n\nWe also opened HutsScene.ai from Illustrator CC 23.1 directly in VectorCraft 0.25.3 for the web in headless Chrome on a Mac. We moved the middle hut as a group and undid the move. VectorCraft reported leaving one brush out of the Brushes panel. In its PNG export, the shadow under the nearest hut was slightly darker than in Illustrator’s image. We reopened a .vectorcraft copy. We didn’t save it back to .ai. This check didn’t count toward the SVG grade.",
    ],
    [
      "VectorCraft’s user feedback grade comes from 46 reports. Of those, 37 are YouTube comments, and 20 of the comments are under a single video.",
    ],
    [
      "For the file test, Illustrator exported 21 published drawings as SVG. We opened each SVG in VectorCraft, checked that it looked right, changed one part, saved it, and checked whether it reopened in Illustrator without a repair prompt, with the edit in place, and looking right. One drawing had already failed, so we didn’t open it in Illustrator. We didn’t count differences that Illustrator’s own version of the SVG shows too. That decided two drawings. Without that rule, 9 of the 20 would have passed instead of 11. We couldn’t tell for one drawing, so 19 have a clear result. Two different AI models compared the pictures. Where they disagreed, another reader decided, using the same model as one of the first two. We left one drawing out because it is also part of another drawing in the set, leaving 20.",
    ],
  ],
  original: "illustrator",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "logo",
      clip: vectorcraftLogoClip,
      heading: "Can you build a logo out of simple shapes?",
      blocks: [
        {
          text: [
            "**You can build a logo from simple shapes and still adjust the pieces.** With the sun on its own layer, you can move it behind the mountains without touching the ridges. Pathfinder lets you join shapes or cut one from another, a step SVG-Edit can’t do.",
          ],
        },
        {
          images: [
            {
              label: "Separate shapes",
              detail: "VectorCraft",
              src: "/store-preview/guides/illustrator/vectorcraft-logo-before.webp?v=5d62a8b59f",
              alt: "VectorCraft 0.25.3 zoomed to 200% on a geometric mountain logo with the yellow sun and green ridge selected as two separate objects and the Pathfinder tools shown on the right",
              width: 1280,
              height: 800,
            },
            {
              label: "After Pathfinder",
              detail: "VectorCraft",
              src: "/store-preview/guides/illustrator/vectorcraft-logo-after.webp?v=69a5cdc145",
              alt: "The same mountain logo in VectorCraft 0.25.3 after Pathfinder Minus Front cuts the sun out of the green ridge into a single notched path",
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "Send a PDF if the client only needs to view or print the logo. If they expect an editable .ai file, do the job in Illustrator.",
          ],
        },
        {
          text: [
            "In Agent-Native, two read-only mods help polish icons before export: Compare gaps marks the odd space in a row or column of shapes, and Flag fractional edges outlines shapes whose edges land between whole pixels at your export scale.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "pen-tablet",
      heading: "How reliable is pen pressure in VectorCraft?",
      blocks: [
        {
          text: [
            "**Some tablet users report that pressing harder makes no difference to the line.** VectorCraft’s bug tracker also has reports of missed clicks. One Linux user says an update fixed their problem.",
          ],
        },
        {
          text: [
            "We haven’t tested a tablet ourselves. Users also report remapping layer-stacking shortcuts on Mac and control points locking up after envelope distortion.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "trace-a-photo",
      heading: "How closely does a traced image match the original?",
      body: "**The butterfly’s orange turned brown after tracing.** Fine details can look speckled too. That makes tracing a better starting point for a stylized illustration than for a faithful copy.\n\nExpand lets you recolor individual shapes, but that’s slow on a busy photo. VectorCraft recommends starting with an image no wider than 1,500 pixels.",
      images: [
        {
          label: "VectorCraft",
          detail: "After Image Trace",
          src: "/store-preview/guides/illustrator/butterfly-trace-vectorcraft.webp",
          alt: "VectorCraft 0.25.3 showing the traced butterfly with a brown patch on its upper wing",
          width: 1760,
          height: 1100,
        },
      ],
    },
    {
      kind: "story",
      id: "print-and-type",
      heading: "Can I prepare a design for print?",
      blocks: [
        {
          text: [
            "**VectorCraft lists print essentials, though type and PDF bugs remain.** It supports PDF/X export, reusable text styles and Separations Preview, where we viewed cyan ink on its own without printing.",
          ],
        },
        {
          text: [
            "Users report missing variable-font sliders, styled Illustrator text splitting into separate lines on paste, and uneven stroke transitions carrying into exported PDFs. Missing fonts in an imported SVG can also leave pink boxes behind text.",
          ],
        },
        {
          text: [
            "For developer or AI workflows, VectorCraft’s separate command-line app includes an ",
            {
              text: "MCP server",
              href: "https://github.com/storytold/vectorcraft/blob/c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d/crates/mcp/src/lib.rs",
            },
            " for drawing and inspecting artwork. We haven’t run the server ourselves.",
          ],
        },
        {
          images: [
            {
              label: "VectorCraft",
              detail: "Cyan plate detail",
              src: "/store-preview/guides/vectorcraft/vectorcraft-cyan-detail.webp?v=fd8bda695a",
              alt: "VectorCraft Separations Preview panel detail with only the Cyan eye active beside the dark full-density cyan plate circle segment",
              width: 360,
              height: 365,
            },
          ],
        },
      ],
      clip: vectorcraftPrintAndType,
    },
  ],
  questions: [
    [
      "Can a developer automate a drawing?",
      "**An AI assistant can draw and inspect artwork** through the MCP server in VectorCraft’s separate command-line app. We haven’t run the server ourselves.",
      "MCP server code",
      "https://github.com/storytold/vectorcraft/blob/c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d/crates/mcp/src/lib.rs",
    ],
    [
      "Can VectorCraft open my .ai files?",
      "**Try a copy of your file.** We opened one .ai drawing directly, moved a hut and undid the move. VectorCraft left one brush out of the Brushes panel. Its makers warn that some brushes and effects can turn into plain shapes.",
      "VectorCraft's supported formats",
      "https://github.com/storytold/vectorcraft#readme",
    ],
    [
      "Can I send a VectorCraft file to someone with Illustrator?",
      "**Send a PDF for viewing or printing.** For edits, watch for missing layers and effects in .ai files and stray lines or boxes in SVGs.",
      "What VectorCraft still lacks",
      "https://github.com/storytold/vectorcraft/blob/main/docs/gaps.md",
    ],
    [
      "Is VectorCraft ready for paid work?",
      "**It fits simple SVG, PNG or PDF jobs**, though it’s still an alpha with reported crashes and uneven PDF strokes.",
      "VectorCraft's current status",
      "https://github.com/storytold/vectorcraft#status",
    ],
    [
      "Does it work on an iPad?",
      "**VectorCraft has no iPad app.** It runs on desktop computers and in a desktop browser.",
      "Where VectorCraft runs",
      "https://github.com/storytold/vectorcraft#readme",
    ],
    [
      "What about Inkscape?",
      "**Inkscape is another free choice for SVG drawings.** It also supports multipage layouts.",
      "Inkscape",
      "https://inkscape.org/",
    ],
  ],
};
