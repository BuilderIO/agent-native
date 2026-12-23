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
    "Tested December 2026 · VectorCraft 0.27.0, command-line tool and web version",
  choice:
    "A free, open-source Illustrator alternative for Mac, Windows, Linux and the browser",
  reason:
    "VectorCraft puts the tools, panels and shortcuts where an Illustrator user expects them, and it opens many .ai files directly.",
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
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/zion-map-vectorcraft.webp",
      alt: "A shaded relief map of Zion National Park open in VectorCraft",
      caption:
        "A map of Zion National Park in VectorCraft, with shaded mountains, roads and labels.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/layers-vectorcraft.webp",
      alt: "The Denali map in VectorCraft with 24 named layers listed on the right",
      caption: "VectorCraft lists the map's layers by name on the right.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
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
        text: "Map: U.S. National Park Service",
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
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
  ],
  verdict: {
    intro:
      "VectorCraft is a free drawing app for logos, icons, posters and maps, laid out so much like Illustrator that you can follow most tutorials written for it. **It’s at its best when you hand over a finished PDF or SVG.** Getting an Illustrator file in goes much better than sending an editable one back. The first version only came out in October 2026, so keep copies of anything you care about.",
    good: [
      "**Your old .ai files don’t need Adobe to open.** All nine National Park Service maps we tried came up, including two saved without the PDF copy that Illustrator can tuck inside a file. On the Denali map, the roads, rivers and icons all landed where they should.",
      "**You can get back into a drawing, not just look at it.** Hide the trails on that map and work on the rivers alone, because its layers came across. Click a riverbank and its points appear, ready to move, smooth or cut.",
      "**It goes well past basic shapes.** We turned a photo of a bird into flat shapes with Image Trace, and looked at one printing ink at a time. The makers also list gradient mesh and several artboards in one file.",
    ],
    bad: [
      "**Don’t promise anyone an editable .ai.** VectorCraft can save one, but its makers warn that layers and live effects may not survive. Coming the other way, effects and some brushes turn into plain shapes, so you can’t adjust them as you would in Illustrator.",
      "**Small differences can still spoil a print.** About 1% of the Denali picture changed, mostly the lettering. A Yosemite map lost its mountain shading, and some pale-edged labels faded on another. Compare each file with a PDF of the original before it goes to a printer.",
      "**Drawing tablets are hit and miss.** Its public bug list has reports of pens that don’t click or don’t change the width of a line, though one Linux user says a later update fixed theirs. Crashes come up there too. The makers call VectorCraft an alpha and put it at about two-thirds ready for professional work.",
    ],
  },
  headline: "How does VectorCraft feel next to Illustrator?",
  body: "Like sitting at a colleague's desk. VectorCraft's tools run down the left, and layers and properties sit on the right. **You can follow an Illustrator tutorial and find most of the buttons.** It's also young, and some people report crashes and drawing tablets that don't respond.",
  result:
    "VectorCraft opened all nine Illustrator maps with its command-line tool, from a small visitor-area map to large, detailed park maps.",
  snag: "Effects and some brushes arrive in VectorCraft as plain shapes. It can save .ai too, but layers and effects may not survive the trip. Its makers call it about two-thirds ready for professional work.",
  comparison: "Features",
  tradeoff:
    "VectorCraft covers logos, icons, posters and maps, with gradient mesh, image tracing and several artboards in one file. It has no review links for clients and can't draw from a written description.",
  compatibility: {
    heading: "Will your Illustrator files open in VectorCraft?",
    body: "Usually. On this Denali map, **about 1% of the picture differed from the Park Service's own PDF**, mostly lettering that moved slightly. On other maps, some pale-edged labels faded and one lost its mountain shading. Install the original fonts first, then compare the result with a PDF.",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Switch to VectorCraft if you make your own logos, icons, posters or maps and hand over a PDF or an SVG.** It's also a good way to open old .ai files after you stop paying Adobe. Stay with Illustrator if clients expect an editable .ai file back, or if you draw all day with a tablet.",
  feedback:
    "Early users like how close VectorCraft feels to Illustrator. On its public bug list, people report crashes and drawing tablets that don't respond.",
  method: [
    [
      "We opened the nine maps with VectorCraft’s command-line tool. We haven’t tested gradient mesh or several artboards in one file.",
    ],
  ],
  original: "illustrator",
  studies: {
    "denali-map": {
      heading: "How closely VectorCraft matches Illustrator’s file",
      body: "Roads, rivers, trails and icons all land where they should in VectorCraft. **The changes are mostly in the lettering.** We made the VectorCraft copy with its command-line tool.",
      images: [
        {
          label: "Original",
          src: "/store-preview/guides/illustrator/denali-map-original.webp",
          alt: "The National Park Service’s own PDF of the Denali map",
          width: 3200,
          height: 2295,
        },
        {
          label: "VectorCraft",
          src: "/store-preview/guides/illustrator/denali-map-vectorcraft.webp",
          alt: "The same map exported from VectorCraft",
          width: 3200,
          height: 2294,
        },
        {
          label: "What changed",
          src: "/store-preview/guides/illustrator/denali-map-difference.webp",
          alt: "The differences between the two maps marked in red",
          width: 3200,
          height: 2295,
        },
      ],
    },
  },
  stories: [
    {
      kind: "images",
      id: "layers",
      heading: "Can VectorCraft keep an Illustrator file's layers?",
      body: "It did here. This map arrived with its trails, roads, rivers and labels on 24 named layers. **You can hide the trails, lock the rivers and work on one thing at a time.** The labels are still text, so fixing a place name doesn't mean drawing it again. Install the map's font before you do.",
      images: [
        {
          label: "Layers",
          src: "/store-preview/guides/illustrator/layers-vectorcraft.webp",
          alt: "The Denali map’s layers listed in VectorCraft, from Scale bar to non park land",
          width: 2200,
          height: 1375,
        },
        {
          label: "Text",
          src: "/store-preview/guides/illustrator/text-vectorcraft.webp",
          alt: "A red note on the Denali map selected in VectorCraft, with its font and size on the right",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Map: ",
        {
          text: "U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      ],
    },
    {
      kind: "images",
      id: "labels",
      heading: "Will the text look the same in VectorCraft?",
      body: 'Mostly, but labels can move. Near the bottom of this map the lettering is right, yet "Denali Visitor Center to" now runs into the road sign beside it. **On a map or a package, that\'s a mistake a customer will see.** Check every label against a PDF. If a font is missing, VectorCraft can switch it when you edit the words, so install your fonts first.',
      images: [
        {
          label: "Original",
          src: "/store-preview/guides/illustrator/denali-map-original.webp",
          alt: "The Park Service’s own PDF of the Denali map",
          width: 3200,
          height: 2295,
        },
        {
          label: "VectorCraft",
          src: "/store-preview/guides/illustrator/denali-map-vectorcraft.webp",
          alt: "The same map exported from VectorCraft, with one label touching a road sign",
          width: 3200,
          height: 2294,
        },
      ],
      credit: [
        "Map: ",
        {
          text: "U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      ],
    },
    {
      kind: "images",
      id: "curves",
      heading: "Can you reshape curves in VectorCraft like in Illustrator?",
      body: "Yes. Click a line with the white arrow and its points appear. You can move one, smooth it, cut the line or join two ends from the bar along the bottom of the map. One person reports that the handles on a curve don't always appear, so try this early.",
      images: [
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
          text: "U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      ],
    },
    {
      kind: "images",
      id: "trace",
      heading: "Can VectorCraft turn a photo into shapes?",
      body: "Yes, with Image Trace. Pick a ready-made setting for photos, logos or line art, and **the picture becomes shapes you can recolor and enlarge.** A photo turns into many small pieces and loses fine detail, like this bird's dark beak. For a clean logo, start with a sharp, simple image.",
      images: [
        {
          label: "Photo",
          src: "/store-preview/guides/illustrator/trace-photo-vectorcraft.webp",
          alt: "A photo of a snowy egret open in VectorCraft",
          width: 2200,
          height: 1375,
        },
        {
          label: "Traced",
          src: "/store-preview/guides/illustrator/trace-vectorcraft.webp",
          alt: "The same egret in VectorCraft, redrawn as flat shapes in 16 colors",
          width: 2200,
          height: 1375,
        },
        {
          label: "Shapes",
          src: "/store-preview/guides/illustrator/trace-shapes-vectorcraft.webp",
          alt: "The outlines of the traced shapes and the Image Trace settings in VectorCraft",
          width: 2200,
          height: 1375,
        },
      ],
      credit: ["Photo: NASA/Kennedy Space Center"],
    },
  ],
  questions: [
    [
      "Can VectorCraft open my .ai files?",
      "Usually, yes. The artwork tends to look right, but effects and some brushes can't be adjusted afterwards. Keep your originals.",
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
