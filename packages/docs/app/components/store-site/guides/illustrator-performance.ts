import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**VectorCraft saved a detailed map soonest.** Inkscape took the longest to recolor. Illustrator opened the map and recolored faster than Inkscape, while Inkscape saved faster. Illustrator and VectorCraft were close at opening, and SVG-Edit and VectorCraft were close at recoloring. On a simple logo you may notice less difference.\n\nVectorCraft couldn’t keep a recovery copy of a drawing this large. Its status bar says so a few seconds after an edit. Smaller drawings don’t come back right after a reload either, so save often.";
const method =
  "December 30, 2026 · We used the middle time of five rounds for each job. All four apps used the same 35 MB map of islands, 8,100 × 5,400 with 19,533 shapes, and did three jobs: opening it, turning one island black and saving it as an SVG. We clicked visible commands and added up the waits after each click or drag. Waits between steps and typing names aren’t timed, and neither is starting the apps. Saving ends when the complete file is on disk. We opened a second map first as a warm-up. All ran in one session on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2, a different Mac from our December 28 test: Adobe Illustrator 31.0.1, Inkscape 1.4.3, and the web editions of VectorCraft 0.25.3 and SVG-Edit 7.5.0 in Chrome 159. We give full credit to any app within a tenth of a second of the fastest.";
const limits =
  "SVG-Edit’s speed grade is a B by a narrow margin, and so is Illustrator’s overall grade. We time every click from the moment the mouse button goes down, as before. If we took off the fraction of a second our script holds the button, SVG-Edit’s speed grade would be a C.\n\nSeparate AI readers, who hadn’t seen the times or scores, set where each step ends from the recordings, apart from the final save. For loading, selecting and clearing on the map, they watched only one fixed part of the screen, the same for all four apps, and didn’t count side panels. The status bar and side panels sometimes changed later.";

export const illustratorTrial: Trial = {
  platform: "mac",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawing-pair/mac-four-1230.md",
  images: [],
  runs: [
    {
      app: "Adobe Illustrator",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [3590, 3570, 3609, 3632, 3581],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [1686, 1668, 1580, 1731, 1652],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [3215, 3211, 3215, 3239, 3221],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Inkscape",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [4090, 4023, 4143, 4195, 4187],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [2792, 2190, 2788, 2780, 2760],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [2445, 2342, 2474, 2456, 2434],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "VectorCraft",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [3632, 3707, 3901, 3882, 3772],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [1047, 1056, 1076, 1061, 1033],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [1328, 1301, 1334, 1270, 1273],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "SVG-Edit",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [4524, 4566, 4596, 4687, 4644],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [963, 967, 940, 908, 965],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [2531, 2564, 2552, 2539, 2564],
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
    "Median times for three jobs on one map, five rounds each · December 30, 2026",
  evidence: "How we timed it, and every run",
};
