import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "FigCraft opened our large design in about 1.5 seconds, OpenPencil needed about 12.6. Copying everything on the page took FigCraft 0.6 seconds and OpenPencil 4.5, and exporting one frame as a large PNG 1.2 against 2 seconds. You’ll notice it most when you open big files. This was one design with 9,704 layers, so a small file may feel much closer. FigCraft ran in the browser from a copy on a rented Mac, so its times don’t include loading the web app. Figma and Agent-Native Design weren’t in this test.";
const method =
  "We timed OpenPencil 0.18.0 (its Mac app) and FigCraft 0.20.0 (in Chrome 159) on Dec 25, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2), without an internet connection. Both opened the same public design with 9,704 layers and 36 pictures. Each app did every job three times. OpenPencil’s times for opening were far apart, so both apps opened the design twice more. The middle time counts. Each app gets a tenth of a second per job without a deduction.";
const limits =
  "Opening runs from handing over the file (19.6 MB, 36 pictures) until the page is completely drawn. Duplicating runs from Cmd+D until both copies are drawn and nothing in the window changes any more. Exporting is two waits added up: from Export until the app’s export window is there, and from the save click until the file is written. OpenPencil’s first opening took 15.8 seconds, the four after it 12.4 to 12.7. OpenPencil replaced five fonts that weren’t on the Mac. FigCraft approximated some vector line styles and image filters. Five of the design’s 75 objects are hidden. OpenPencil duplicates them too, FigCraft leaves them out. FigCraft would also have skipped 23 locked objects, so we unlocked them first, outside the timed part. A separate reader compared pictures of the whole page and of five frames from both apps, without knowing any times. Nothing was missing, as far as the pictures show. We time from pictures of the window. FigCraft’s pictures came up to 0.9 seconds apart while it opened the file, so it may have been finished a little earlier than its time says. Counted at the earliest possible moment, both letters stay the same. Whichever single round we leave out, FigCraft is faster in all three jobs and both letters stay the same. We checked that the app was in front before our actions, but didn’t record the screen throughout, so a brief interruption could have gone unnoticed.";

export const figmaTrial: Trial = {
  fullGroup: true,
  translatedNotes: ["speed.designAppsTimed"],
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/figcraft-openpencil/README.md",
  images: [],
  runs: [
    {
      app: "FigCraft",
      tasks: [
        {
          task: "Open a design with 9,704 layers",
          ms: [1457.7, 1475.4, 1474.2, 1477.5, 1473.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Duplicate the whole page, 9,704 layers",
          ms: [485.3, 579.7, 579.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export one frame as a PNG, 2,592 x 3,486 pixels",
          ms: [1188.9, 1201, 1195.9],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "OpenPencil",
      tasks: [
        {
          task: "Open a design with 9,704 layers",
          ms: [15754.5, 12396.4, 12652.6, 12449.6, 12556.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Duplicate the whole page, 9,704 layers",
          ms: [4648.8, 4467.6, 4470.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export one frame as a PNG, 2,592 x 3,486 pixels",
          ms: [2041.4, 2047.1, 2049.5],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const figmaPerformance = {
  summary,
  method,
  limits,
  scope: "Median times for three jobs on one design · December 25, 2026",
  evidence: "How we timed it, and every run",
};
