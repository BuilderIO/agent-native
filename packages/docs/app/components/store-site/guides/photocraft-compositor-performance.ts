import type { Trial } from "../store-fieldwork";

const summary =
  "On the same Mac, **Compositor opened a large Photoshop file and exported a PNG sooner than PhotoCraft.** Their layered PSD saves were close.";

const method =
  "We opened the same synthetic 604 MB PSD (8192 × 6144, three raster layers) in Compositor 2.2.1 (build 96) as a Mac app and PhotoCraft 0.24.6 as an app inside Agent-Native Desktop 0.2.2685, both installed with Get, on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2 on December 30, 2026. Each job ran five counted rounds, and the middle time counts. The apps took turns going first. Each time adds up the waits from each click or key press until the screen finished changing, or for the last step of a save, until the file was complete. Typing the file name and folder isn’t counted.\n\nPhotoCraft’s open times varied a lot, from about 3 to 10 seconds, partly because of a small late shift in the Mac’s file window. We count that shift. Without it, PhotoCraft’s middle opening time is about 3.4 seconds instead of 6.6, and it still gets a C on this test. PhotoCraft’s Export menu opened while the pointer rested on it, before the clock started, which helps PhotoCraft.\n\nTwo AI readers, who hadn’t seen the times or scores, set where each step ended from the recordings, and a third settled the one larger difference. An earlier run of PhotoCraft’s web edition on another Mac still showed “Saving…” 90 seconds after it had written the PSD. This run didn’t. These were simple image layers, so the test says nothing about keeping text, masks or effects editable. We timed Photoshop in a separate test with GIMP and PhotoCraft, shown below.";

export const photocraftCompositorTrial: Trial = {
  // The page’s test details say which test each grade comes from.
  noSeparateNote: true,
  platform: "mac",
  graded: true,
  fullGroup: true,
  metric: "Compositor and PhotoCraft on a Mac",
  summary,
  method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/photocraft-compositor/README.md",
  // The Photoshop page’s main test timed 1.9.5, and this chart timed 2.2.1.
  timedVersions: [
    { app: "Compositor", timed: "1.9.5 / 2.2.1", checked: "2.1.1" },
  ],
  gradeNotes: {
    Compositor: "This chart compares Compositor with PhotoCraft.",
    PhotoCraft:
      "PhotoCraft ran inside Agent-Native here and opened the file more slowly than it did in Chrome in our Photoshop test. Photoshop exported a PNG far sooner than PhotoCraft did.",
  },
  images: [],
  runs: [
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [1946, 1968, 1940, 1977, 1927],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a full-size PNG",
          ms: [1872, 1791, 1826, 1838, 1857],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Write a layered PSD",
          ms: [4015, 3989, 3985, 3903, 3938],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open the 604 MB PSD",
          ms: [6551, 3386, 3387, 10262, 7731],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a full-size PNG",
          ms: [3297, 3351, 3292, 3371, 3327],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Write a layered PSD",
          ms: [4159, 4146, 4176, 4168, 4159],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

export const photocraftCompositorPerformance = {
  summary,
  method,
  scope:
    "Median times for three jobs with one 604 MB three-layer PSD · five rounds · December 30, 2026",
  limits:
    "We tested one three-layer file on a Mac. Photoshop wasn’t in this test.",
  evidence: "How we timed it, and every run",
};
