import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustrator: OriginalGuide = {
  slug: "illustrator",
  name: "Adobe Illustrator",
  icon: "/store-preview/brands/illustrator.png",
  slides: [],
  plans:
    "Illustrator costs $22.99 a month on a yearly plan in the US, with a 7-day free trial. Checked December 2026.",
  choices: [
    {
      name: "Inkscape",
      href: "https://inkscape.org/",
      fit: "for a long-established free drawing program with its own way of working",
    },
  ],
  guideLink: "Compare all the free Illustrator alternatives",
  performance: {
    summary:
      "**VectorCraft was faster at opening the map and at saving it. Turning one island black took similar times.** Opening the map took VectorCraft 3.5 seconds and SVG-Edit 4.6. Turning one island black took VectorCraft 1.1 seconds and SVG-Edit 1.3. Saving the map as an SVG took 1.7 and 2.3 seconds. Both ran in Chrome.",
    scope:
      "Median times for three jobs on one map, five rounds each. Both ran in Chrome from a small server on the same Mac.",
    method:
      "On December 24, 2026, we tested on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159. We ran VectorCraft 0.25.3 (web edition) and SVG-Edit 7.5.0 in Chrome from a small server on the same Mac, taking turns. Five rounds per app, no round thrown out; the times below are medians. We timed three separate jobs on a 35 MB map, each on a fresh copy: opening it, turning one island black and saving the map as an SVG. We always clicked visible commands and didn’t time starting the apps. The map is a generated picture of islands, 8,100 × 5,400, with 19,529 irregular patches of 112 points each and four square corner marks. This map has far more detail than a typical logo or icon. The opening time runs from the first menu click through fitting the map to the window, selecting one patch and clearing the selection. We opened the test map, then a different map. Only the final opening of the test map counted. The color time runs from dragging a selection around the island through changing its fill, deselecting, selecting one changed patch and clearing it. The saving time runs from the first click on the save menu through the options to the last change to the file. The two seconds we wait to be sure the file is finished, and reopening it to check the edits, aren’t in the time. The saved copy has the original colors. We also grouped one island on the map. That took under a second in both apps, so it doesn’t count. Opening in SVG-Edit includes two clicks to fit the drawing to the window. VectorCraft fits it by itself. We give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that.",
    limits:
      "SVG-Edit’s B is a close call. Leave out one of VectorCraft’s three slower rounds and it drops to a C. We give every job a tenth of a second of leeway. Counted for each click instead, SVG-Edit would get an A (90). SVG-Edit also kept working for 1.5 to 3.3 seconds per job after the picture looked finished. Our clock doesn’t count that, because you can already see the result. If we added it, SVG-Edit would get a D. VectorCraft opened the map in about 2.1 seconds in two rounds and 3.5 seconds in the other three. We don’t know why. The letters compare these two apps only.",
    evidence: "How we timed it, and every run",
  },
  studies: [
    {
      kind: "images",
      id: "vectorcraft-trace-a-photo",
      heading: "Can you edit a single color after tracing a photo?",
      body: "**Expanding the trace made individual patches editable.** We changed one patch on the butterfly’s wing in VectorCraft. The 16-color trace turned orange to brown and speckled the fine detail. Our photo was 2,000 pixels wide, above the app’s recommended 1,500.",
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
};
