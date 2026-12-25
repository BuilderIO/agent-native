import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustratorTrial: Trial = {
  summary:
    "We timed three jobs on one map in Chrome. Median times, VectorCraft against SVG-Edit: 3.5 and 4.6 seconds to open a map with 19,533 shapes, 1.1 and 1.3 seconds to change 4,562 of them at once, and 1.7 and 2.3 seconds to save it as an SVG.",
  method:
    "December 24, 2026 · We tested on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159, one after the other on the same Mac. Both ran in Chrome from a small server on that Mac. VectorCraft 0.25.3, web edition, and SVG-Edit 7.5.0. Five rounds per app, no round thrown out. We opened a 35 MB map, changed 4,562 shapes in one step and saved the drawing as an SVG, always by clicking visible commands. We didn't time starting the apps. Grouping the island took under a second in both apps, so it doesn't count. SVG-Edit's A is a close call. Leave out one of VectorCraft's three slower rounds and it drops to a B. SVG-Edit also kept working for 1.5 to 3.3 seconds per job after the picture looked finished. Our clock doesn't count that, because you can already see the result. If we added it, SVG-Edit would get a D. VectorCraft opened the map in about 2.1 seconds in two rounds and 3.5 seconds in the other three. We don't know why. Opening in SVG-Edit includes two clicks to fit the drawing to the window. VectorCraft fits it by itself. The letters compare these two apps only. We haven't timed Illustrator yet. When we do, we'll work out all the scores again.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawing-pair/README.md",
  images: [],
  runs: [
    {
      app: "VectorCraft",
      tasks: [
        {
          task: "Open a map with 19,533 shapes",
          ms: [],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 4,562 of them at once",
          ms: [],
          rounds: [1, 2, 3, 4, 5],
        },
        { task: "Save it as an SVG", ms: [], rounds: [1, 2, 3, 4, 5] },
      ],
    },
    {
      app: "SVG-Edit",
      tasks: [
        {
          task: "Open a map with 19,533 shapes",
          ms: [],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 4,562 of them at once",
          ms: [],
          rounds: [1, 2, 3, 4, 5],
        },
        { task: "Save it as an SVG", ms: [], rounds: [1, 2, 3, 4, 5] },
      ],
    },
  ],
};
