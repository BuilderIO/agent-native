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

const overview =
  "**Photoshop was fastest on all three jobs** in a Mac test against GIMP and PhotoCraft. In a separate test with a larger file, Compositor exported a PNG in about half the time PhotoCraft took.";

export const photoshopPerformance = {
  ...photocraftCompositorPerformance,
  summary: overview,
  scope:
    "Two Mac tests and one Linux test, with three jobs each · December 26 and 27, 2026",
  limits:
    "A script ran Photoshop’s jobs, so its times leave out menus and dialogs. We haven’t timed Photoshop against Compositor. The files had only simple image layers.",
};
