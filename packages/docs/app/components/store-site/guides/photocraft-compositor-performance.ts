import type { Trial } from "../store-fieldwork";

const summary =
  "**Compositor opened a 604 MB PSD and exported a full-size PNG in about half the time** PhotoCraft took on the same Mac. It also saved a layered PSD faster, by about a third of a second.";

const method =
  "We ran Compositor 1.9.5 (build 91) as a Mac app and PhotoCraft 0.24.6 for the web in Google Chrome 159.0.8154.113 on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2, 1920 × 1080 display). Both apps ran offline. We haven’t timed Compositor 2.1.1, the version used for some feature checks on this page. We used a synthetic uncompressed 8192 × 6144 RGB PSD (604 MB) with three opaque 8-bit raster layers. We set the Folder window to the same starting state before each PhotoCraft round. On December 26, 2026, each app exported both files three times in separate sessions. On December 27 the apps took turns opening the file first over five rounds on the same Mac. The middle time counts for each job. Opening ran from confirming the file in the picker to the last visible change, including PhotoCraft’s memory prompt, plus the answer to a click on the middle layer. PhotoCraft’s time includes the outline that blinks around the selected layer. Even without the blink, opening takes about three seconds and PhotoCraft still gets a C. PNG export and layered PSD save ran from the command through the last file change, excluding path entry and the five-second stability check. We inspected every finished picture ourselves before opening the times and verified every pixel in the PNG, the PSD preview and all three layers. These were simple image layers, so the test says nothing about keeping text, masks or effects editable. We timed Photoshop in a separate test with GIMP and PhotoCraft, shown below.";

export const photocraftCompositorTrial: Trial = {
  separateGradeSources: {
    shared: "PhotoCraft",
    other: "Compositor",
    extra: "GIMP",
    sentence:
      "Photoshop’s and Compositor’s speed grades compare the two on larger files. GIMP’s and PhotoCraft’s grades compare them with Photoshop on a smaller file, so don’t set them beside Compositor’s.",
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
          ms: [1589.8, 1549.2, 1561.9, 1567.7, 1553.4],
          rounds: [1, 2, 3, 4, 5],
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
          ms: [3632.1, 3616.9, 3662.7, 3662.2, 3609.7],
          rounds: [1, 2, 3, 4, 5],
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
    "Median times for three jobs with one 604 MB three-layer PSD · five rounds for opening, three for each export · December 26 and 27, 2026",
  limits:
    "We tested one three-layer file on a Mac. We timed the web edition of PhotoCraft and the Mac app for Compositor. Photoshop wasn’t in this test.",
  evidence: "How we timed it, and every run",
};
