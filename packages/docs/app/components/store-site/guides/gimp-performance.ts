import type { Trial } from "../store-fieldwork";

const gimpSummary =
  "**GIMP was faster than PhotoCraft on all three jobs on Linux.** The biggest saving came when writing a layered PSD, which took about half as long as in PhotoCraft.\n\nBoth preserved the picture in PNG and PSD. The layers were simple images, so we can’t tell whether text or effects would stay editable.";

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
    GIMP: "GIMP’s Linux results compare it with PhotoCraft’s web edition. Photoshop wasn’t in this test.",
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
