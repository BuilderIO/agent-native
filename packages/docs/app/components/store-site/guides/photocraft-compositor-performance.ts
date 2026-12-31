import type { Trial } from "../store-fieldwork";

const summary =
  "On the same Mac, **Compositor opened and saved a large Photoshop file sooner than PhotoCraft.** Pixelmator Pro opened the file sooner than both.";

const method =
  "We opened the same synthetic 604 MB PSD (8192 × 6144, three raster layers) in Compositor 1.9.5 (build 91) as a Mac app and PhotoCraft 0.24.6 for the web, running locally in Chrome for Testing 159.0.8154.6, on one M5 Pro Mac with 48 GB of memory and macOS 27.2 on December 30, 2026. Each job ran three counted rounds, and the middle time counts. For opening, the apps took turns going first. Each time runs from the press that started the job until the screen showed the finished result and any saved file had stopped changing, whichever came later. Compositor’s export opens on PSD, so choosing PNG takes one extra click, which is included in its time. PhotoCraft still showed “Saving…” 90 seconds after it had written the PSD, so its save counts as more than 90 seconds. The file itself was complete. We haven’t timed Compositor 2.1.1, the version used for some feature checks on this page. These were simple image layers, so the test says nothing about keeping text, masks or effects editable. We timed Photoshop in a separate test with GIMP and PhotoCraft, shown below.";

export const photocraftCompositorTrial: Trial = {
  // The page’s test details say which test each grade comes from.
  noSeparateNote: true,
  platform: "mac",
  graded: true,
  fullGroup: true,
  metric: "Compositor and PhotoCraft on a Mac",
  summary,
  method,
  timesNote:
    "A newer test on a Mac mini found Compositor faster at the PNG export. We’re updating this chart after one more test.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/photocraft-compositor/README.md",
  timedVersions: [{ app: "Compositor", timed: "1.9.5", checked: "2.1.1" }],
  gradeNotes: {
    Compositor: "This chart compares Compositor with PhotoCraft in a browser.",
    PhotoCraft:
      "This chart compares Compositor with PhotoCraft in a browser. Photoshop exported a PNG far sooner than PhotoCraft did.",
  },
  images: [],
  runs: [
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [2315, 2464, 2343],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [4150, 4300, 4190],
          rounds: [1, 2, 3],
        },
        {
          task: "Write a layered PSD",
          ms: [3710, 3610, 4040],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [3272, 3419, 3288],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a full-size PNG",
          ms: [3360, 3370, 3320],
          rounds: [1, 2, 3],
        },
        {
          task: "Write a layered PSD",
          ms: [90000, 90000, 90000],
          rounds: [1, 2, 3],
          moreThan: [1, 2, 3],
        },
      ],
    },
  ],
};

export const photocraftCompositorPerformance = {
  summary,
  method,
  scope:
    "Median times for three jobs with one 604 MB three-layer PSD · three rounds · December 30, 2026",
  limits:
    "We tested one three-layer file on a Mac. We timed the web edition of PhotoCraft and the Mac app for Compositor. Photoshop wasn’t in this test.",
  evidence: "How we timed it, and every run",
};
