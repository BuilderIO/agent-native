import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**FigCraft stayed quick in all three jobs.** Duplicating a few hundred shapes took OpenPencil about twelve seconds, and Agent-Native Design (which we make) paused longest when pasting a large drawing.\n\nExporting a picture felt quick in all three, though Design took about a second.";
const method =
  "On December 28, 2026 we ran OpenPencil 0.19.0 from its own website and, from the test Mac, FigCraft’s web edition 0.20.0 and Agent-Native Design (commit a1d352b1). All three used the same new Chrome 159 profile on a Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We ran Design’s production build with sign-in turned off, which needs the server’s development setting. We did not measure whether that setting changes its times. A later fix to Design’s pasting wasn’t in the version we tested. Figma wasn’t in this test.\n\nThe drawings were simple made-up shapes: 3,150 to paste, 315 to duplicate and 70 to export. Paste ran from Cmd+V in a new, empty file to the last change on screen. Before pasting we clicked the canvas, then waited 10 seconds in Design, 1 in OpenPencil and half a second in FigCraft. That wait isn’t counted. Duplicate ran from choosing Duplicate in the menu to the last change on screen. Export ran from the final export button to the finished 1,600 x 1,000 PNG. We used the middle of three times for each job and allowed a tenth of a second per job.\n\nDesign’s picture flickered once after duplicating. We stopped the clock before a late change only when the picture before and after it was exactly the same. Counting the flicker would make its duplicate time about 3.9 seconds, with the same grade. Design’s first export, in practice, took about 4 seconds. We also tried duplicating 630 shapes, without grading it. OpenPencil finished, but on one try Chrome said the page wasn’t responding for about 45 to 55 seconds first.";

export const figmaTrial: Trial = {
  separateGradeSources: {
    shared: "FigCraft",
    extra: "Figma",
    other: "OpenPencil",
    sentence:
      "Figma’s and FigCraft’s speed grades cover viewing the same file, with Figma in its signed-out online preview, including the network wait. OpenPencil and Agent-Native Design were graded in a separate editing test.",
  },
  fullGroup: true,
  translatedNotes: ["speed.designAppsTimed"],
  summary,
  method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/figcraft-openpencil/README.md",
  images: [],
  runs: [
    {
      app: "FigCraft",
      tasks: [
        {
          task: "Paste 3,150 shapes",
          ms: [87, 94, 99],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 315 shapes",
          ms: [396, 406, 396],
          rounds: [1, 2, 3],
        },
        {
          task: "Export 70 shapes as a 1,600 x 1,000 PNG",
          ms: [99, 105, 103],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "OpenPencil",
      tasks: [
        {
          task: "Paste 3,150 shapes",
          ms: [472, 517, 458],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 315 shapes",
          ms: [11948, 11800, 11916],
          rounds: [1, 2, 3],
        },
        {
          task: "Export 70 shapes as a 1,600 x 1,000 PNG",
          ms: [111, 107, 106],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Design",
      tasks: [
        {
          task: "Paste 3,150 shapes",
          ms: [4230, 4177, 3997],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 315 shapes",
          ms: [2292, 2293, 2379],
          rounds: [1, 2, 3],
        },
        {
          task: "Export 70 shapes as a 1,600 x 1,000 PNG",
          ms: [1076, 1059, 1049],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const figmaPerformance = {
  summary,
  method,
  scope: "Median times for three jobs on made-up drawings · December 28, 2026",
  limits:
    "The results cover simple drawings on a Mac. FigCraft and Agent-Native Design ran from the test Mac, and OpenPencil from its website. Figma’s grade covers viewing only.",
  evidence: "How we timed it, and every run",
};

export const figmaViewingTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope: "Viewing only · Five rounds on one Mac · December 27, 2026",
  summary:
    "**FigCraft opened a local design in less than half the time Figma took online.** Figma’s signed-out Community preview had to wait for the network. Only viewing counts toward these grades.\n\nWith a Figma account, moving a frame with the keyboard was faster in Figma. Zooming felt about the same. FigCraft opened the saved design faster, helped by a local file and an editor that was already open.",
  method:
    "We used Chrome 159 on an M4 Mac with 16 GB of memory. We opened the USWDS Design Kit Beta with the browser cache off. In FigCraft 0.20.0 we dropped in the local file and dismissed the import report. We switched between four matching pages 20 times and zoomed in and out five times on the same color swatches. We timed 20 page changes and 10 zoom actions until the canvas updated. Figma scored 74.22, just below a B. Leaving out one round at a time gave 72.61 to 74.60, a C every time. The apps fit the pages differently. FigCraft’s page switching varied by 36% between rounds. We kept all five.\n\nSigned-in editing, not graded: on a Mac mini with M2 Pro, Figma was faster at moving a frame seven times with the keyboard (2.71 seconds against FigCraft’s 4.96). Zooming seven times was level (2.36 and 2.43 seconds). FigCraft opened a saved design in 0.66 seconds against Figma’s 2.41, partly because its file was on the Mac and its editor was already loaded, while Figma loaded from the cloud.",
  gradeNotes: {
    Figma:
      "Figma’s grade covers viewing a 59-page design in its signed-out online preview. Opening includes the network wait. FigCraft opened the same file locally. Signed-in editing doesn’t count toward the grade.",
    FigCraft:
      "FigCraft’s grade covers viewing the same file as Figma, not editing. OpenPencil and Agent-Native Design were graded on editing.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/figcraft-openpencil/viewing.md",
  images: [],
  runs: [
    {
      app: "Figma",
      tasks: [
        {
          task: "Open the 59-page design",
          ms: [
            4950.627685546875, 4680.677734375, 4799.15869140625, 5600.653,
            6045.976,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Switch pages 20 times",
          actions: 20,
          ms: [
            2217.786376953125, 2245.747314453125, 2185.59423828125, 1834.646,
            1846.374,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Zoom in and out five times",
          actions: 10,
          ms: [
            1383.677978515625, 1363.997314453125, 1329.275634765625, 1407.656,
            1350.963,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "FigCraft",
      tasks: [
        {
          task: "Open the 59-page design",
          ms: [
            1880.720458984375, 1933.2578125, 1915.771240234375, 1924.094,
            1932.564,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Switch pages 20 times",
          actions: 20,
          ms: [
            905.29541015625, 597.639404296875, 927.474365234375, 915.606,
            889.739,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Zoom in and out five times",
          actions: 10,
          ms: [
            1774.9296875, 1704.302001953125, 1748.181396484375, 1768.455,
            1701.774,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
