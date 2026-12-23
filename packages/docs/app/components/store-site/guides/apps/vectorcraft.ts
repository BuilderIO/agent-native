import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vectorcraft: AppGuide = {
  id: "vectorcraft",
  name: "VectorCraft",
  path: "/apps/reviews/vectorcraft/",
  title: "VectorCraft review: Can it replace Illustrator in 2027?",
  description:
    "VectorCraft suits people who make their own logos, icons, posters or maps and hand over a PDF or SVG. Keep Illustrator if clients need an editable .ai file.",
  edition:
    "Tested December 2026 · VectorCraft 0.27.0 web edition and command-line tool. Get installs the web edition 0.25.3.",
  choice:
    "A free, open-source Illustrator alternative for Mac, Windows, Linux and the browser",
  reason:
    "VectorCraft puts the drawing tools where an Illustrator user expects them and lets you check each ink before printing.",
  window: {
    src: "/store-preview/guides/illustrator/denali-map-window-vectorcraft.webp",
    width: 2200,
    height: 1375,
    alt: "A National Park Service map of the Denali visitor area open in VectorCraft, with tools on the left and properties on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/illustrator/denali-map-window-vectorcraft.webp",
      alt: "A map of the Denali visitor area open in VectorCraft",
      caption:
        "A park map in VectorCraft, with tools on the left and properties on the right.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service (public domain)",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/text-vectorcraft.webp",
      alt: "A map label selected in VectorCraft with type controls on the right",
      caption:
        "Select a label in VectorCraft to see its font and size on the right.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service (public domain)",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/layers-vectorcraft.webp",
      alt: "The Denali map in VectorCraft with named layers listed on the right",
      caption: "VectorCraft lists the map's layers by name on the right.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service (public domain)",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/curves-vectorcraft.webp",
      alt: "A river selected in VectorCraft with the points along its banks showing",
      caption: "Each point along this river can be moved in VectorCraft.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service (public domain)",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/inks-vectorcraft.webp",
      alt: "VectorCraft showing only the cyan ink of the Denali map, in shades of gray",
      caption:
        "VectorCraft can show one ink at a time before you print. This is only the map's cyan.",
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
      "VectorCraft is a free drawing app for logos, icons, posters and maps. **It’s at its best when you hand over a finished PDF or SVG.** The first version only came out in October 2026, so keep copies of anything you care about.",
    good: [
      "**You can work on one layer at a time.** Hide the trails on a map while you adjust a riverbank. Lock the river layer before you move the labels.",
      "**You can reshape a line without redrawing it.** Select a curve with the white arrow to see its points and the controls for smoothing a bend.",
      "**It goes well past basic shapes.** In the web edition we viewed a map one printing ink at a time. Its Image Trace tool turns a picture into shapes. The makers also list gradient mesh and several artboards in one file.",
    ],
    bad: [
      "**Don’t promise anyone an editable .ai.** VectorCraft can save one, but its makers warn that layers and live effects may not survive. Coming the other way, effects and some brushes turn into plain shapes, so you can’t adjust them as you would in Illustrator.",
      "**There’s no link for client comments.** Send a PDF and agree on where to collect corrections before the first round of changes.",
      "**Drawing tablets are hit and miss.** Its public bug list has reports of pens that don’t click or don’t change the width of a line. Crashes come up there too. The makers call VectorCraft an alpha and put it at about two-thirds ready for professional work.",
    ],
  },
  headline: "How does VectorCraft feel next to Illustrator?",
  body: "Like sitting at a colleague's desk. VectorCraft's tools run down the left, and layers and properties sit on the right. **Choose the white arrow to work on individual points along a curve.** It's also young, and some people report crashes and drawing tablets that don't respond.",
  result:
    "In the web edition, use the Layers panel to hide everything except the part you’re drawing.",
  snag: "Effects and some brushes arrive in VectorCraft as plain shapes. It can save .ai too, but layers and effects may not survive the trip. Its makers call it about two-thirds ready for professional work.",
  comparison: "Features",
  notes: {
    "open-ai-files":
      "VectorCraft supports .ai, but some brushes and effects become plain shapes. Keep the original to adjust the effects later.",
    "save-an-ai-file-someone-else-can-edit":
      "VectorCraft’s makers warn that layers and live effects can change when you save as .ai.",
    "combine-and-cut-shapes":
      "Use Pathfinder to join shapes or cut one out of another.",
    "several-artboards-in-one-file":
      "Keep different versions of a logo on separate artboards in one document.",
    "turn-a-picture-into-vector-shapes":
      "Use Image Trace to turn a picture into editable shapes.",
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
    "edit-svg-files": "You can edit SVG shapes directly in VectorCraft.",
    "draw-and-reshape-curves":
      "Select a curve with the white arrow to move its points.",
    gradients:
      "Choose a linear gradient for a straight blend or a radial gradient for one that spreads from a center.",
  },
  tradeoff:
    "VectorCraft’s makers list Image Trace, gradient mesh and several artboards in one file. It has no review links for clients and can't draw from a written description.",
  compatibility: {
    heading: "What if your client needs an editable .ai file?",
    body: "VectorCraft supports .ai files, but its makers warn that layers and live effects can change when you save in that format. **If a client needs to edit the original in Illustrator, keep working in Illustrator.** Agree on a PDF or SVG first if you’re switching.",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Switch to VectorCraft if you make your own logos, icons, posters or maps and hand over a PDF or an SVG.** Stay with Illustrator if clients expect an editable .ai file back, or if you draw all day with a tablet.",
  feedback:
    "Early users like how close VectorCraft feels to Illustrator. On its public bug list, people report crashes and drawing tablets that don't respond.",
  method: [
    [
      "We checked .ai support with VectorCraft’s command-line tool and web edition. We tried the ink preview in the web edition. The remaining feature marks come from the makers’ documentation and code.",
    ],
  ],
  original: "illustrator",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "layers",
      heading: "How do you work on one part of a drawing?",
      body: "In VectorCraft’s web edition, use Layers to **hide the trails or lock the rivers** while you edit a place name. Select a text label to see its font and size on the right.",
      images: [
        {
          label: "Illustrator",
          src: "/store-preview/guides/illustrator/layers-illustrator.webp",
          alt: "Illustrator’s Layers panel beside the Denali map",
          width: 2200,
          height: 1375,
        },
        {
          label: "VectorCraft layers",
          src: "/store-preview/guides/illustrator/layers-vectorcraft.webp",
          alt: "The Denali map’s layers listed in VectorCraft, from Scale bar to non park land",
          width: 2200,
          height: 1375,
        },
        {
          label: "VectorCraft text",
          src: "/store-preview/guides/illustrator/text-vectorcraft.webp",
          alt: "A red note on the Denali map selected in VectorCraft, with its font and size on the right",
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
      id: "curves",
      heading: "Can you reshape curves in VectorCraft like in Illustrator?",
      body: "In the web edition, clicking a line with the white arrow shows its points and controls for smoothing, cutting and joining paths. One user reported that curve handles sometimes disappear, so try selecting a bend before you commit to a detailed drawing.",
      images: [
        {
          label: "Illustrator",
          src: "/store-preview/guides/illustrator/curves-illustrator.webp",
          alt: "Points along the riverbank selected in Illustrator",
          width: 2200,
          height: 1375,
        },
        {
          label: "VectorCraft",
          src: "/store-preview/guides/illustrator/curves-vectorcraft.webp",
          alt: "The points along a river’s banks showing in VectorCraft",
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
      id: "printing-inks",
      heading: "Can you check one ink before printing?",
      body: "Yes. Illustrator lists the inks in Separations Preview. In VectorCraft’s web edition we isolated cyan to see exactly where it would print. **Check each ink separately** if a label needs to print in a single color.",
      images: [
        {
          label: "Illustrator",
          src: "/store-preview/guides/illustrator/inks-illustrator.webp",
          alt: "Illustrator’s Separations Preview beside the Denali map",
          width: 2200,
          height: 1375,
        },
        {
          label: "VectorCraft",
          src: "/store-preview/guides/illustrator/inks-vectorcraft.webp",
          alt: "The cyan ink alone on the same map in VectorCraft",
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
      kind: "story",
      id: "client-comments",
      heading: "Can you send a client a link for comments?",
      blocks: [
        {
          text: [
            "VectorCraft lacks Illustrator’s review links. Send a PDF and agree on one place to collect corrections so you can tell which version the client marked up.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Can VectorCraft open my .ai files?",
      "VectorCraft supports .ai, but some effects and brushes become plain shapes. Keep your originals.",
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
      "It's a well-known free choice with a long history and its own way of doing things. This guide covers apps you can get and change through our Store.",
      "Inkscape",
      "https://inkscape.org/",
    ],
  ],
};
