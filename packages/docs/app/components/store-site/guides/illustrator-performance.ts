import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**VectorCraft did all three jobs on a detailed map soonest.** SVG-Edit recolored almost as fast. Inkscape took the longest to recolor, and Illustrator the longest to open the map. On a simple logo you may notice less difference.\n\nVectorCraft couldn’t keep crash recovery for a drawing this large, so save often. Its status bar says so a few seconds after an edit. You can still select and zoom right after opening or recoloring.";
const method =
  "December 28, 2026 · We used the middle time of five rounds for each job. Inkscape has four rounds for opening and saving and three for recoloring, because our own script failed in the others. All four apps used the same 35 MB map of islands, 8,100 × 5,400 with 19,533 shapes, and did three jobs: opening it, turning one island black and saving it as an SVG. We clicked visible commands and added up the waits after each click or drag. Waits between steps and typing names aren’t timed, and neither is starting the apps. Saving ends when the complete file is on disk. We opened a second map first as a warm-up. Illustrator 31.0.1 crashed in 2 of 7 timed tries at opening the file on our Mac mini. We reran that job for every app, so the crashed tries aren’t in these times. We didn’t test whether it happens on other Macs. All ran on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2: Adobe Illustrator 31.0.1, Inkscape 1.4.3, and the web editions of VectorCraft 0.25.3 and SVG-Edit 7.5.0 in Chrome 159. We give full credit to any app within a tenth of a second of the fastest.";
const limits =
  "We stopped each job at the last change to the map, menu or dialog. The status bar and side panels sometimes changed later. In VectorCraft, the status bar changed several seconds after a recolor to say it couldn’t save recovery data. It keeps that data in the browser’s storage for the site, which is too small for this map. To check whether late changes hold you up, we selected a shape and zoomed right after opening and after recoloring. Every app responded within a second of its usual time. We didn’t try while VectorCraft was saving its recovery data. Illustrator opened the map in about 4 seconds in two rounds and about 8 in the other three. We don’t know why.";

export const illustratorTrial: Trial = {
  platform: "mac",
  // Inkscape has fewer rounds, because our own script failed in the others.
  extendedTasks: [
    "Open a 35 MB map with 19,533 shapes",
    "Turn one island black on a 35 MB map",
    "Save 19,533 shapes as an editable SVG",
  ],
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawing-pair/mac-four-1228.md",
  images: [],
  runs: [
    {
      app: "Adobe Illustrator",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [7700, 4070, 4120, 7850, 7790],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [1870, 1870, 1900, 2000, 1940],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [2520, 2580, 2520, 3400, 2520],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Inkscape",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [4460, 4530, 4590, 4490],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [3140, 2780, 3150],
          rounds: [1, 2, 3],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [2790, 2800, 2840, 2790],
          rounds: [1, 2, 3, 4],
        },
      ],
    },
    {
      app: "VectorCraft",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [4010, 4000, 4120, 4050, 4170],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [1130, 1160, 1110, 1160, 1100],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [1290, 1380, 1390, 1320, 1320],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "SVG-Edit",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [6570, 6690, 6690, 6690, 6750],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [1350, 1360, 1380, 1350, 1360],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [2550, 2630, 2620, 2710, 2640],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

export const illustratorPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs on one map, up to five rounds each · December 28, 2026",
  evidence: "How we timed it, and every run",
};
