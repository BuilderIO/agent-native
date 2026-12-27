import type { Trial } from "../store-fieldwork";

const gimpSummary =
  "**GIMP was faster on all three jobs on Linux.** The biggest saving came when writing a layered PSD, which took about half as long as in PhotoCraft.\n\nBoth preserved the picture in PNG and PSD. The layers were simple images, so we can’t tell whether text or effects would stay editable.";

export const gimpTrial: Trial = {
  platform: "linux",
  graded: true,
  fullGroup: true,
  timesOnly: ["PhotoCraft"],
  metric: "GIMP and PhotoCraft on Linux",
  summary: gimpSummary,
  method:
    "On December 26, 2026, we ran GIMP 3.2.2 and PhotoCraft 0.24.6 for the web in Chromium 156.0.8078.159 on one Linux computer with an NVIDIA L4. Every pixel matched in the PNG, the PSD preview and all three raster layers. After two practice runs each, we alternated which app went first in three rounds and took the middle time for each job. We timed opening from the Open button to the last redraw, including PhotoCraft’s memory prompt. We timed each export from the command through the last file change, including the dialogs. GIMP reported that its Glycin image loader ran without its own sandbox during export. That may have saved GIMP some time. Both apps ran offline.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/gimp-photocraft/README.md",
  gradeNotes: {
    GIMP: "We timed GIMP against the web version of PhotoCraft on Linux. Photoshop wasn’t in this test.",
  },
  images: [],
  runs: [
    {
      app: "GIMP",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [8524.22, 8227.66, 9320.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [9444.14, 9451.74, 9411.48],
          rounds: [1, 2, 3],
        },
        {
          task: "Write a layered PSD",
          ms: [8929.38, 9037.26, 8855.79],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [12163.43, 12798.37, 12517.22],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [10883.06, 10925.34, 10948.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Write a layered PSD",
          ms: [19123.57, 19326.39, 19099.82],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const gimpMacTrialSummary =
  "In a separate Mac test, GIMP saved a PNG faster and PhotoCraft resized the image faster. Opening covers only the wait from the final confirmation until the picture appeared. PhotoCraft already had the file by then. The main grades still use GIMP’s Linux test and PhotoCraft’s test against Compositor.";

export const gimpMacTrial: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  metric: "GIMP and PhotoCraft on a Mac",
  scope: "Three rounds on one Mac · December 27, 2026",
  summary: gimpMacTrialSummary,
  method:
    "We used GIMP 3.2.8 and the web edition of PhotoCraft 0.24.6 on an M4 Mac mini with 16 GB of memory and macOS 26.6.2. GIMP went first in rounds one and three. We used the same two-layer 7,680 × 5,760 PSD. Opening excluded PhotoCraft’s file handoff and memory warning. PNG timing ended at the last file change. All six exports matched the original pixel for pixel. All six resized files kept both layers at 3,840 × 2,880. The timer missed PhotoCraft’s second resize, so we repeated just that job in a fresh session.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/gimp-photocraft/december-27.md",
  images: [],
  runs: [
    {
      app: "GIMP",
      tasks: [
        {
          task: "Show the picture after final confirmation",
          ms: [2206.60104167, 2192.60454169, 2344.92750001],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the original as PNG",
          ms: [1405.50691599, 1416.32483402, 1409.74808398],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [3152.19670832, 3145.04433331, 3145.34966668],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Show the picture after final confirmation",
          ms: [1612.22708333, 1595.79354164, 1592.86004168],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the original as PNG",
          ms: [2034.472, 2027.44933301, 2036.38129202],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [2284.04145834, 2297.35441664, 2278.09162501],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
