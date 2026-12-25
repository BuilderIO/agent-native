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
    [
      "Inkscape",
      "https://inkscape.org/",
      "for a long-established free drawing program with its own way of working",
    ],
  ],
  guideLink: "Compare all the free Illustrator alternatives",
  performance: {
    summary:
      "**VectorCraft was faster at opening the map and at saving it. Changing the shapes took similar times.** Opening a map with 19,533 shapes took VectorCraft 3.5 seconds and SVG-Edit 4.6, counting only the apps’ own time. Changing 4,562 of them at once took VectorCraft 1.1 seconds and SVG-Edit 1.3. Saving it as an SVG took 1.7 and 2.3 seconds. Both ran in Chrome.",
    scope:
      "The apps’ own time on three jobs on one map, five rounds each. Both ran in Chrome from a small server on the same Mac.",
    method:
      "On December 24, 2026, we tested on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159. We ran VectorCraft 0.25.3 (web edition) and SVG-Edit 7.5.0 in Chrome from a small server on the same Mac, taking turns. Five rounds per app, no round thrown out; the times below are medians. We opened a 35 MB map, changed 4,562 shapes in one step and saved the drawing as an SVG, always by clicking visible commands. We didn't time starting the apps. Grouping the island took under a second in both apps, so it doesn't count. Opening in SVG-Edit includes two clicks to fit the drawing to the window. VectorCraft fits it by itself. We give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that.",
    limits:
      "SVG-Edit's A is a close call. Leave out one of VectorCraft's three slower rounds and it drops to a B. SVG-Edit also kept working for 1.5 to 3.3 seconds per job after the picture looked finished. Our clock doesn't count that, because you can already see the result. If we added it, SVG-Edit would get a D. VectorCraft opened the map in about 2.1 seconds in two rounds and 3.5 seconds in the other three. We don't know why. The letters compare these two apps only. We haven't timed Illustrator yet. When we do, we'll work out all the scores again.",
    evidence: "How we timed it, and every run",
    shortLabels: {
      "Open a map with 19,533 shapes": "Open the map",
      "Change 4,562 of them at once": "Change shapes",
      "Save it as an SVG": "Save as SVG",
    },
  },
  studies: [],
};
