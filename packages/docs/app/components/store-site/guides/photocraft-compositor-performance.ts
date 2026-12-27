import type { Trial } from "../store-fieldwork";

const summary =
  "**Compositor exported a full-size PNG in about half the time** PhotoCraft took on the same Mac. Compositor also opened and saved a layered PSD faster, by less than half a second per task.";

const method =
  "On December 26, 2026, we ran Compositor 1.9.5 (build 91) as a Mac app and PhotoCraft 0.24.6 for the web in Google Chrome 159.0.8154.113 on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2, 1920 × 1080 display). Both apps ran offline in separate sessions on the same Mac, not alternating. We haven’t timed Compositor 2.1.1, the version used for some feature checks on this page. After practice, each app ran three counted rounds on a synthetic uncompressed 8192 × 6144 RGB PSD (604 MB) with three opaque 8-bit raster layers, and the middle time counts for each job. We set the Folder window to the same starting state before each PhotoCraft round. Opening ran from confirming the file in the picker through the last visible canvas redraw and a click on the middle layer to confirm the editor responded, including PhotoCraft’s memory confirmation prompt. PhotoCraft scored 74.66, just below the B threshold of 75. In Compositor, a faint trace of the open dialog was still fading when our timer counted the picture as ready. Its opening time may be up to about 53 ms too short, and PhotoCraft’s grade could then be a B. PNG export and layered PSD save ran from the command through the last file change, excluding path entry and the five-second stability check. We inspected every finished picture ourselves before opening the times and verified every pixel in the PNG, the PSD preview and all three layers. These were simple image layers, so the test says nothing about keeping text, masks or effects editable. We timed Photoshop in a separate test with GIMP and PhotoCraft, shown below.";

export const photocraftCompositorTrial: Trial = {
  separateGradeSources: {
    shared: "PhotoCraft",
    other: "Compositor",
    extra: "GIMP",
    sentence:
      "Photoshop’s speed grade comes from a separate Mac test, where GIMP and PhotoCraft each got a C. GIMP’s grade here comes from a Linux test, and PhotoCraft’s from the Mac test against Compositor.",
  },
  platform: "mac",
  graded: true,
  fullGroup: true,
  metric: "Compositor and PhotoCraft on a Mac",
  summary,
  method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/photocraft-compositor/README.md",
  timedVersions: [{ app: "Compositor", timed: "1.9.5", checked: "2.1.1" }],
  gradeNotes: {
    Compositor:
      "These Mac results compare Compositor with PhotoCraft in a browser. Photoshop wasn’t in this test.",
    PhotoCraft:
      "These Mac results compare Compositor with PhotoCraft in a browser. Photoshop wasn’t in this test.",
  },
  images: [],
  runs: [
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [2580.0, 2545.6, 2584.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [1568.8, 1565.2, 1512.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Write a layered PSD",
          ms: [3841.5, 3878.3, 3872.0],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [3054.8, 3065.2, 3073.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [3331.6, 3342.1, 3291.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Write a layered PSD",
          ms: [3988.5, 4384.8, 4171.7],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const photocraftCompositorPerformance = {
  summary,
  method,
  scope:
    "Median times for three jobs with one 604 MB three-layer PSD, three rounds each · December 26, 2026",
  limits:
    "We tested one three-layer file on a Mac. We timed the web edition of PhotoCraft and the Mac app for Compositor. Photoshop wasn’t in this test.",
  evidence: "How we timed it, and every run",
};
