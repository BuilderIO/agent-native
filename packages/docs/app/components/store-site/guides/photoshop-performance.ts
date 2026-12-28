import type { Trial } from "../store-fieldwork";
import { photocraftCompositorPerformance } from "./photocraft-compositor-performance";

const summary =
  "**Photoshop was fastest on all three jobs.** Photoshop exported the PNG in less than half the time either free app took. GIMP and PhotoCraft’s web edition opened the PSD about equally fast. PhotoCraft was quicker to resize it, while GIMP was quicker to export it.";

export const photoshopMacTrial: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  metric: "Photoshop, GIMP and PhotoCraft on a Mac",
  scope: "Three to five rounds on one Mac · December 27, 2026",
  summary,
  method:
    "On December 27, 2026, we ran Photoshop 2027 (28.1.0), GIMP 3.2.8 and PhotoCraft 0.24.6 for the web in Google Chrome 159.0.8154.113 on one M4 Mac mini with 16 GB of memory and macOS 26.6.2. All three used the same 7,680 × 5,760 PSD with two layers. After practice, we ran three rounds of all jobs, then two more of the PNG export and resize because some of those times varied by more than 15%. We changed the order each time, and the middle time counts for each job. We timed opening from handing over the file until the picture appeared. For PhotoCraft that includes its memory warning. A script confirmed the warning, and about 0.43 seconds of each opening was our timer waiting to do so. The PNG clock stopped at the last change to the file. We had planned to time Photoshop’s PNG until its script returned (median 1.15 seconds). After seeing the results we switched to the finished file (0.59 seconds), because that’s how we timed GIMP and PhotoCraft. Its opening and resizing times end when the script returned after telling Photoshop to redraw, and we didn’t check on screen that the picture had appeared by then. GIMP and PhotoCraft end when the picture stopped changing. An empty Photoshop script took about 0.08 seconds, which we left in its times. GIMP’s resizes ranged from 3.14 to 3.65 seconds, with a median of 3.20, and we don’t know why they varied that much. With the original PNG timing, Photoshop scored 100, GIMP 67.18 and PhotoCraft 66.76. All three letter grades stayed the same. Every PNG matched the original pixel for pixel, and every resized picture kept both layers at 3,840 × 2,880.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/photoshop-gimp-photocraft/README.md",
  gradeNotes: {
    Photoshop:
      "A script ran Photoshop’s jobs, so its times leave out menus and dialogs. We ran GIMP and PhotoCraft from the keyboard and mouse.",
  },
  images: [],
  runs: [
    {
      app: "Photoshop",
      tasks: [
        {
          task: "Open the 398 MB PSD",
          ms: [1676.4, 1900.22, 1668.86],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the original as PNG",
          ms: [604.5, 585.03, 594.61, 594.57, 601.68],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Resize to half width and height",
          ms: [1240.04, 1228.79, 1229.19, 1226.98, 1233.01],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "GIMP",
      tasks: [
        {
          task: "Open the 398 MB PSD",
          ms: [2203.39, 2197.67, 2333.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the original as PNG",
          ms: [1375.07, 1379.63, 1386.75, 1378.81, 1383.58],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Resize to half width and height",
          ms: [3136.02, 3157.48, 3649.89, 3609.82, 3203.94],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open the 398 MB PSD",
          ms: [2192.66, 2179.81, 2192.68],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the original as PNG",
          ms: [2029.89, 2009.4, 2014.86, 2039.02, 2013.09],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Resize to half width and height",
          ms: [2265.6, 2246.1, 2238.77, 2268.43, 2235.42],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

const compositorSummary =
  "**Compositor opened a large PSD and saved a full-size PNG sooner than Photoshop on a Mac.** Resizing to half size took each about a second.";

export const photoshopCompositorTrial: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  metric: "Photoshop and Compositor on a Mac",
  scope:
    "Three rounds for opening and exporting and five for resizing · Mac · December 27 and 28, 2026",
  summary: compositorSummary,
  method:
    "December 27 and 28, 2026 · Photoshop 2027 (28.1.0) and Compositor 1.9.5 (build 91) ran on one Mac with an M4 chip and macOS 26.6.2. Both apps opened fresh copies of the same files. Opening used a 604 MB PSD of 8,192 × 6,144 pixels. Exporting a PNG and resizing to half size used a 708 MB PSD of 10,240 × 7,680 pixels, because both apps finished those jobs on the smaller file in under a second. Opening and resizing ran from the press to the finished picture in a screen recording, which is accurate to about a thirtieth of a second. Exporting ran from pressing Return in the save window to the last write of the file. We used the middle time of three rounds for opening and exporting, and of five for resizing, because Photoshop’s resize times varied by more than 15%. The apps didn’t take turns going first: Photoshop went first in every round but the fourth resize round. We repeated Photoshop’s first opening after its test file had been overwritten, and recorded Compositor’s second opening again after losing the recording. Compositor shows a small “Working...” sign, which stayed up to a tenth of a second after its PNG was written. Photoshop’s and Compositor’s grades in the table come from this test. GIMP’s and PhotoCraft’s come from their test with Photoshop on a smaller file, where a script ran Photoshop’s jobs.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/photoshop-compositor/README.md",
  timedVersions: [{ app: "Compositor", timed: "1.9.5", checked: "2.1.1" }],
  gradeNotes: {
    Compositor:
      "This comparison covers opening a large PSD, saving a PNG and resizing it in Compositor and Photoshop on one Mac.",
  },
  images: [],
  runs: [
    {
      app: "Photoshop",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [4400, 4967, 5067],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [1172, 1184, 1225],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [900, 933, 733, 933, 833],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [1800, 1833, 1700],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [933, 931, 951],
          rounds: [1, 2, 3],
        },
        {
          task: "Resize to half width and height",
          ms: [967, 1000, 1000, 1000, 1000],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

const overview =
  "**Compositor opened a large PSD and saved a PNG sooner than Photoshop** on a Mac. In another Mac test on a smaller file, Photoshop was fastest of it, GIMP and PhotoCraft.";

export const photoshopPerformance = {
  ...photocraftCompositorPerformance,
  summary: overview,
  // The page is about Photoshop, so the closed section draws a test that has it.
  chart: ["Photoshop", "Compositor"],
  scope:
    "Three Mac tests and one Linux test, with three jobs each · December 26 to 28, 2026",
  limits:
    "In the test with GIMP and PhotoCraft, a script ran Photoshop’s jobs, so its times leave out menus and dialogs. The files had only simple image layers.",
};
