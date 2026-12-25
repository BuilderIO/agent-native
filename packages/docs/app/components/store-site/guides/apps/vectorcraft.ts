import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vectorcraft: AppGuide = {
  id: "vectorcraft",
  name: "VectorCraft",
  path: "/apps/reviews/vectorcraft/",
  title: "VectorCraft review: Can it replace Illustrator in 2027?",
  description:
    "VectorCraft is a free, open-source drawing app with Illustrator’s layout, tools and shortcuts for logos, icons, posters and maps. Its makers say it opens many .ai files, but layers and live effects may not survive saving back to .ai.",
  edition:
    "Tested December 2026 · VectorCraft 0.25.3, the web edition Get installs",
  choice:
    "A free, open-source Illustrator alternative for Mac, Windows, Linux and the browser",
  reason:
    "VectorCraft puts the tools, panels and shortcuts where an Illustrator user expects them, and its makers say it opens many .ai files.",
  window: {
    src: "/store-preview/guides/illustrator/vectorcraft-sail-clip.webp",
    alt: "A sailboat drawing in VectorCraft, with anchor points on the green sail and panels on the right",
    width: 1280,
    height: 800,
  },
  slides: [
    {
      src: "/store-preview/apps/vectorcraft.webp",
      alt: "The Neon Drive poster in VectorCraft with the title selected",
      width: 2240,
      height: 1400,
      credit: {
        text: "Screenshot and Neon Drive artwork by the VectorCraft contributors (MIT)",
        href: "https://github.com/storytold/vectorcraft",
        license: "/store-preview/apps/CREDITS.txt",
      },
    },
  ],
  credits: [
    {
      text: "VectorCraft Pathfinder picture: VectorCraft 0.25.3, our own logo with Pathfinder open.",
    },
  ],
  verdict: {
    intro:
      "VectorCraft is a free drawing app for logos, icons, posters and maps, with a layout familiar to Illustrator users. **It’s at its best when you hand over a finished PDF or SVG.** Its makers warn that layers and live effects may not survive saving to .ai, and that some brushes and effects arrive as plain shapes. The first version only came out in October 2026, so keep copies of anything you care about.",
    good: [
      "**VectorCraft’s makers list .ai support.** You can try opening the original before asking for an SVG copy.",
      "**It goes well past basic shapes.** The makers list Image Trace, gradient mesh and several artboards in one file.",
      "**You can hide part of a drawing.** We hid the whole village by switching off its layer, or just the front hut by switching off its group.",
    ],
    bad: [
      "**Don’t promise anyone an editable .ai.** VectorCraft can save one, but its makers warn that layers and live effects may not survive. Coming the other way, effects and some brushes turn into plain shapes, so you can’t adjust them as you would in Illustrator.",
      "**Drawing tablets are hit and miss.** Its public bug list has reports of pens that don’t click or don’t change the width of a line, though one Linux user says a later update fixed theirs. Crashes come up there too. The makers call VectorCraft an alpha and put it at about 70% ready for professional work.",
    ],
  },
  headline: "How does VectorCraft feel next to Illustrator?",
  body: "Like sitting at a colleague's desk. VectorCraft's tools run down the left, and layers and properties sit on the right. **Many of the tools are in familiar places.** It's also young, and some people report crashes and pen strokes that don’t register.",
  result:
    "We traced a butterfly photo and changed the color of one patch on its wing. The trace used 16 colors; the orange turned brown and fine details looked speckled.",
  snag: "Effects and some brushes arrive in VectorCraft as plain shapes. It can save .ai too, but layers and effects may not survive the trip. Its makers call it about 70% ready for professional work.",
  comparison: "Features",
  notes: {
    "open-ai-files":
      "VectorCraft’s makers say it opens many .ai files. Some brushes and effects become plain shapes.",
    "save-an-ai-file-someone-else-can-edit":
      "VectorCraft’s makers warn that layers and live effects can change when you save as .ai.",
    "combine-and-cut-shapes":
      "Use Pathfinder to join shapes or cut one out of another.",
    "several-artboards-in-one-file":
      "VectorCraft’s makers list support for several artboards in one document.",
    "turn-a-picture-into-vector-shapes":
      "Use Image Trace, then choose Expand to edit individual shapes.",
    "text-styles-you-can-reuse":
      "Change a text style once to update every heading that uses it.",
    "pdf-x-files-for-printers":
      "VectorCraft supports PDF/X. Ask your printer which version to use.",
    "3d-shapes":
      "VectorCraft can shade 3D shapes, but its lighting and surface textures are limited.",
    "draw-from-a-written-description":
      "VectorCraft has no built-in tool for drawing from a text prompt.",
    "share-a-link-for-comments":
      "Send a PDF for comments. VectorCraft has no built-in review links.",
    "edit-svg-files":
      "In VectorCraft, hiding a group in an SVG hid one hut and left the rest of the scene visible.",
    "draw-and-reshape-curves":
      "In VectorCraft, we moved one point in an SVG with Direct Selection. The curve next to it moved too.",
    gradients: "VectorCraft offers linear and radial gradients.",
  },
  tradeoff:
    "VectorCraft covers logos, icons, posters and maps, with gradient mesh, image tracing and several artboards in one file. It has no review links for clients and can't draw from a written description.",
  performance:
    "**VectorCraft was faster at opening the map and at saving it. Turning one island black took similar times.** Opening the map took VectorCraft 3.5 seconds and SVG-Edit 4.6. Turning one island black took VectorCraft 1.1 seconds and SVG-Edit 1.3. Saving the map as an SVG took 1.7 and 2.3 seconds. Both ran in Chrome.",
  compatibility: {
    heading: "Will your Illustrator files open in VectorCraft?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the original if you need to adjust brushes or effects later.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Illustrator file (.ai)",
          cells: [
            { status: "partial", text: "Opens many, say its makers" },
            "VectorCraft’s makers say it opens .ai files, but some brushes and effects turn into plain shapes.",
          ],
        },
        {
          app: "VectorCraft file saved back as .ai",
          cells: [
            { status: "partial", text: "Layers/effects may change" },
            "VectorCraft’s makers warn that layers and live effects can change when you save as .ai.",
          ],
        },
        {
          app: "Exported SVG edited in VectorCraft, reopened in Illustrator",
          cells: [
            { status: "partial", text: "11 of 20 passed in our test" },
            "Eight of the 20 drawings failed, and we couldn’t tell for one. Most failures were pink boxes behind text or thin lines inside solid map areas.",
          ],
        },
      ],
    },
    body: "**Check the saved file in Illustrator before you promise it to anyone.**",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Switch to VectorCraft if you make your own logos, icons, posters or maps and hand over a PDF or an SVG.** Its makers say it can open many older .ai files. Stay with Illustrator if clients expect an editable .ai file back, or if you draw all day with a tablet.",
  feedback:
    "Early users like how close VectorCraft feels to Illustrator. On its public bug list, people report crashes and pen strokes that don’t register.",
  method: [
    [
      "We assign Illustrator an A for its own format without a separate compatibility test.",
    ],
    [
      "We tried Image Trace and Expand in the web edition of VectorCraft 0.25.3. In an SVG, we moved one point with Direct Selection and the adjoining curve moved with it. In Separations Preview, we could view just the cyan ink in shades of gray. We didn’t print the drawing. Our information about .ai support comes from the makers’ documentation. We haven’t tested gradient mesh or several artboards in one file.",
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
      heading: "Can you build a logo out of simple shapes?",
      blocks: [
        {
          text: [
            "Yes. Our logo has two mountains and a sun inside a ring. **Each part is still its own shape**, so you can move the sun or recolor one mountain without redrawing the rest. When you want a single outline, Pathfinder joins shapes together or cuts one out of another. The panel has the name Illustrator users will look for.",
          ],
        },
        {
          images: [
            {
              label: "VectorCraft",
              src: "/store-preview/guides/illustrator/vectorcraft-logo.webp",
              alt: "VectorCraft 0.25.3 with a geometric mountain-and-sun logo selected and the Pathfinder panel open beside the artboard",
              width: 1440,
              height: 900,
            },
          ],
        },
        {
          text: [
            "Send the finished logo as an SVG or PDF. VectorCraft can save an .ai file too, but its makers warn that layers and live effects may not survive.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "trace-a-photo",
      heading: "Can you edit a photo as separate shapes?",
      body: "With 16 Colors in Image Trace, the orange on a butterfly turned brown and fine details looked speckled. The photo was 2,000 pixels wide, above the 1,500 pixels the app recommends. **Expand split the trace into shapes.** We used the white arrow to select one patch on the wing and change its color.",
      images: [
        {
          label: "After Image Trace",
          src: "/store-preview/guides/illustrator/butterfly-trace-vectorcraft.webp",
          alt: "VectorCraft 0.25.3 showing the traced butterfly with a brown patch on its upper wing",
          width: 1760,
          height: 1100,
        },
      ],
      credit: [
        {
          text: "Chlosyne lacinia",
          href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
        },
        " by Wilfredo Rodríguez (Wilfredor), ",
        {
          text: "CC0 1.0",
          href: "https://creativecommons.org/publicdomain/zero/1.0/",
        },
        ". We traced the photograph in VectorCraft.",
      ],
    },
  ],
  questions: [
    [
      "Can VectorCraft open my .ai files?",
      "VectorCraft’s makers list .ai support. Some brushes and effects turn into plain shapes, so keep your originals.",
      "VectorCraft's supported formats",
      "https://github.com/storytold/vectorcraft#readme",
    ],
    [
      "Can I send a VectorCraft file to someone with Illustrator?",
      "Send an SVG or a PDF. It can also save .ai, but layers and effects may not come through.",
      "What VectorCraft still lacks",
      "https://github.com/storytold/vectorcraft/blob/main/docs/gaps.md",
    ],
    [
      "Is VectorCraft ready for paid work?",
      "For simple jobs where you deliver an SVG, PNG or PDF, it can be. Its makers still call it an early version, so keep backups and check the final file.",
      "VectorCraft's current status",
      "https://github.com/storytold/vectorcraft#status",
    ],
    [
      "Does it work on an iPad?",
      "Illustrator has an iPad app. VectorCraft doesn't. It runs on Mac, Windows, Linux and in a desktop browser.",
      "Where VectorCraft runs",
      "https://github.com/storytold/vectorcraft#readme",
    ],
    [
      "What about Inkscape?",
      "It's a well-known free choice with a long history and its own way of doing things. This guide covers apps you can get and change in Apps & Mods.",
      "Inkscape",
      "https://inkscape.org/",
    ],
  ],
};
