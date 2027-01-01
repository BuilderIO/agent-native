import type { Trial } from "../store-fieldwork";
import { photocraftCompositorPerformance } from "./photocraft-compositor-performance";

const summary =
  "**On a recent Mac, Compositor comes closest to Photoshop.** It exports a big file just as quickly.";

export const photoshopMacTrial: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  metric: "Photoshop, Compositor, GIMP and PhotoCraft on a Mac",
  scope: "Three or five rounds for each job · One Mac · December 30, 2026",
  summary,
  method:
    "December 30, 2026 · The speed test covered Photoshop 2027 (28.1.0), Compositor 1.9.5 (build 91), GIMP 3.2.8 and PhotoCraft 0.24.6, the web copy Get installs, running in Google Chrome. All four shared one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2. Each app did the same three jobs on a fresh copy of the same 604 MB PSD of 8,192 × 6,144 pixels with three layers: open it, export a full-size PNG and resize it to 4,096 × 3,072. One script sent the clicks and keys. Each clock started when the key or button that confirmed the job went down and stopped at the last change on screen, ignoring the pointer’s shape and window buttons. Exporting also waited for the file to be written and any progress sign or dialog to go. Only one app ran at a time and the order changed each round. Opening has five rounds because GIMP’s times varied most; exporting and resizing have three. The middle time counts. Resizing used Automatic in Photoshop, High quality in Compositor, Bicubic Sharper in PhotoCraft and LoHalo in GIMP. Our earlier Photoshop opening time counted about five extra seconds after the file was open. Not graded: a December 27 test with a 398 MB file. Photoshop opened it in 1.68 seconds, PhotoCraft in 2.19 and GIMP in 2.20. Exporting a PNG took Photoshop 0.60 seconds, GIMP 1.38 and PhotoCraft 2.02. The 604 MB test replaced it. We didn’t record why.",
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
          ms: [1038, 1087, 1071, 1053, 1054],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a full-size PNG",
          ms: [864, 819, 850],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [467, 450, 453],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [1463, 1496, 1449, 1459, 1443],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a full-size PNG",
          ms: [769, 763, 756],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [699, 700, 700],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [2288, 2189, 2219, 2219, 2258],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a full-size PNG",
          ms: [2697, 2670, 2669],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [3814, 3857, 3848],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GIMP",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [3904, 2969, 3092, 3111, 3094],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a full-size PNG",
          ms: [1697, 1698, 1697],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [4957, 4603, 4562],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const overview =
  "**Photoshop was the quickest with our big PSD on a Mac.** Compositor gets close, and exports one just as fast. PhotoCraft and GIMP make you wait longer.";

export const photoshopPerformance = {
  ...photocraftCompositorPerformance,
  summary: overview,
  // The page is about Photoshop, so the closed section draws a test that has it.
  chart: ["Photoshop", "Compositor", "PhotoCraft", "GIMP"],
  scope:
    "Two Mac tests and one Linux test, with three jobs each · December 26 to 30, 2026",
  limits: "The test files had only simple image layers.",
};
