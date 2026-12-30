import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**FigCraft was quickest to paste and duplicate, and about level with OpenPencil on export.** OpenPencil was slow to duplicate many shapes, and Agent-Native Design (which we make) paused longest when pasting a large drawing.\n\nAll three took a little over a second to export a large poster. Design was slowest.";
const method =
  "On December 30, 2026 we ran OpenPencil 0.19.0 from its own website and, from the test Mac, FigCraft’s web edition 0.20.0 and Agent-Native Design (commit a1d352b1). All three used the same new Chrome 159 profile on a Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We ran Design’s production build with sign-in turned off, which needs the server’s development setting. We did not measure whether that setting changes its times. A later fix to Design’s pasting wasn’t in the version we tested. Figma wasn’t in this test.\n\nThe drawings were simple made-up shapes: 3,150 to paste and 315 to duplicate. For export, we put all 3,150 shapes on an A2 poster with a white background. Each app got the same drawing: Design imported it inside a plain web page, and the other two pasted it. That setup isn’t counted. Our December 28 test exported 70 shapes at 1,600 x 1,000, which is why every export time went up.\n\nPaste ran from Cmd+V in a new, empty file to the last change on screen. Before pasting we clicked the canvas, then waited 10 seconds in Design, 1 in OpenPencil and half a second in FigCraft. That wait isn’t counted. Duplicate ran from choosing Duplicate in the menu to the last change on screen. Export ran from the final export button to the finished 7,016 x 4,961 PNG. We used the middle of three times for each job and allowed a tenth of a second per job.\n\nDesign’s picture flickered once after duplicating: handles showed briefly on one shape. We counted it. Leaving it out would give about 2.3 seconds, with the same grade.";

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
          ms: [119, 118, 113],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 315 shapes",
          ms: [420, 424, 416],
          rounds: [1, 2, 3],
        },
        {
          task: "Export an A2 poster of 3,150 shapes as a 7,016 x 4,961 PNG",
          ms: [1135, 1132, 1132],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "OpenPencil",
      tasks: [
        {
          task: "Paste 3,150 shapes",
          ms: [487, 471, 464],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 315 shapes",
          ms: [11243, 11351, 11294],
          rounds: [1, 2, 3],
        },
        {
          task: "Export an A2 poster of 3,150 shapes as a 7,016 x 4,961 PNG",
          ms: [1077, 1065, 1053],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Design",
      tasks: [
        {
          task: "Paste 3,150 shapes",
          ms: [3809, 3748, 3764],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 315 shapes",
          ms: [3903, 3883, 3883],
          rounds: [1, 2, 3],
        },
        {
          task: "Export an A2 poster of 3,150 shapes as a 7,016 x 4,961 PNG",
          ms: [1414, 1383, 1353],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const figmaPerformance = {
  summary,
  method,
  scope: "Median times for three jobs on made-up drawings · December 30, 2026",
  limits:
    "The results cover simple drawings on a Mac. FigCraft and Agent-Native Design ran from the test Mac, and OpenPencil from its website. Figma’s grade covers viewing only. An earlier test of opening a design with 9,704 layers isn’t graded: FigCraft took 1.6 seconds, Agent-Native Design 8.6 and OpenPencil 12.7. It used our older rule for when to stop the clock, and FigCraft’s pictures while opening were up to 0.84 seconds apart.",
  evidence: "How we timed it, and every run",
};

export const figmaViewingTrial: Trial = {
  graded: true,
  retiming: "viewing",
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope: "Viewing only · Five rounds on one Mac · December 27, 2026",
  summary:
    "**FigCraft opened a local design in less than half the time Figma took online.** Figma’s signed-out Community preview had to wait for the network. Only viewing counts toward these grades.\n\nWith a Figma account, moving a frame with the keyboard was faster in Figma. FigCraft opened the saved design faster, helped by a local file and an editor that was already open.",
  method:
    "We used Chrome 159 on an M4 Mac with 16 GB of memory. We opened the USWDS Design Kit Beta with the browser cache off. In FigCraft 0.20.0 we dropped in the local file and dismissed the import report. We switched between four matching pages 20 times and zoomed in and out five times on the same color swatches. We timed 20 page changes and 10 zoom actions until the canvas updated. The apps fit the pages differently. FigCraft’s page switching varied by 36% between rounds. We kept all five.\n\nSigned-in editing, not graded: on a Mac mini with M2 Pro, Figma was faster at moving a frame seven times with the keyboard (2.71 seconds against FigCraft’s 4.96). FigCraft opened a saved design in 0.66 seconds against Figma’s 2.41, partly because its file was on the Mac and its editor was already loaded, while Figma loaded from the cloud.",
  gradeNotes: {
    Figma:
      "Figma’s grade covers viewing a 59-page design in its signed-out online preview. Opening includes the network wait. FigCraft opened the same file locally. Signed-in editing doesn’t count toward the grade.",
    FigCraft:
      "FigCraft’s grade covers viewing the same file as Figma, not editing. OpenPencil and Agent-Native Design were graded on editing. Signed in, Figma moved a frame faster than FigCraft.",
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
