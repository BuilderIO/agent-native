import type { Trial } from "../store-fieldwork";
import { photocraftCompositorPerformance } from "./photocraft-compositor-performance";

const summary =
  "**Compositor opened the large PSD in less than half the time Photoshop took.** The two saved a PNG and resized it in about the same time. PhotoCraft’s web edition opened it sooner than Photoshop, but it and GIMP took over four seconds to resize it.";

export const photoshopMacTrial: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  metric: "Photoshop, Compositor, GIMP and PhotoCraft on a Mac",
  scope: "Three rounds on one Mac · December 28, 2026",
  summary,
  method:
    "December 28, 2026 · The speed test covered Photoshop 2027 (28.1.0), Compositor 1.9.5 (build 91), GIMP 3.2.8 and PhotoCraft’s web edition, the copy Get installs, running in Google Chrome. All four shared one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Each app did the same three jobs on a fresh copy of the same 604 MB PSD of 8,192 × 6,144 pixels with three layers: open it, export a full-size PNG and resize it to 4,096 × 3,072. One script sent the clicks and keys. Each clock started at the last press that confirmed the job. Opening and resizing ended at the finished picture in a screen recording, which is accurate to about a thirtieth of a second. Exporting ended at the last write of the file. Only one app ran at a time, the order changed each round and the middle time of three rounds counts. Resizing used Automatic in Photoshop, High quality in Compositor, Bicubic Sharper in PhotoCraft and LoHalo in GIMP. Before round 1, PhotoCraft web 0.24.6 refused the 708 MB 10,240 × 7,680 PSD, estimating 2.84 GB of pixel memory against a 2.15 GB limit, so all apps used the smaller 604 MB 8,192 × 6,144 PSD that opened in practice. We repeated PhotoCraft’s first round because it had used an older copy. We also repeated the first try at round three in all four apps, after an old file stayed open in Compositor and Photoshop crashed.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/photoshop-four-app/README.md",
  timedVersions: [{ app: "Compositor", timed: "1.9.5", checked: "2.1.1" }],
  images: [],
  runs: [
    {
      app: "Photoshop",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [5867, 5733, 6000],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [836, 832, 804],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [1033, 1000, 1100],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [2433, 2467, 2467],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [773, 781, 766],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [1033, 1100, 1100],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [3267, 3300, 3300],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [2903, 2915, 2904],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [4233, 4300, 4400],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GIMP",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [4433, 4400, 4467],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [1879, 1879, 1897],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [5433, 5300, 5200],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const overview =
  "**Compositor opened a large PSD far sooner than Photoshop** on a Mac, and Photoshop saved and resized it sooner than PhotoCraft or GIMP.";

export const photoshopPerformance = {
  ...photocraftCompositorPerformance,
  summary: overview,
  // The page is about Photoshop, so the closed section draws a test that has it.
  chart: ["Photoshop", "Compositor", "PhotoCraft", "GIMP"],
  scope:
    "Two Mac tests and one Linux test, with three jobs each · December 26 to 28, 2026",
  limits: "The test files had only simple image layers.",
};
