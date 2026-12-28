import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**FigCraft felt noticeably quicker on a large design**, especially when opening a heavy file or duplicating dozens of objects at once. OpenPencil took longer to open, and Agent-Native Design (which we make) paused longest while duplicating.\n\n**Exporting a large PNG felt quick in all three**, with little between them. Agent-Native Design saves changes as it draws, while FigCraft and OpenPencil save when you do.";
const method =
  "On Dec 26, 2026, we ran FigCraft 0.20.0 and Agent-Native Design (a1d352b14d74) locally in Chrome 159 and OpenPencil 0.18.0 as a Mac app. All three ran offline on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We added the browser component Design needs for PNG export separately. The times don’t include loading the web app.\n\nThis was one design with 9,704 layers and 36 pictures. Small files may feel much closer. We used the middle of three times for each job and allowed a tenth of a second per job. Figma wasn’t in this test.\n\nOpening ran from handing over the file until all 70 visible objects could be seen. We included the wait for Fit in Design, closing the import report in FigCraft and hiding the panels in OpenPencil. Pictures of FigCraft came up to 0.84 seconds apart during opening. Counting the earliest possible finish left all three grades unchanged.\n\nFor copying, we removed five hidden objects and unlocked the rest first. We timed Cmd+D until the copies were drawn and usable, then checked the saved files. Design moved the view, leaving some copies off screen. When we reopened the board at 2% zoom, some objects looked blank until we selected all 140. In two earlier local tests, Design build 7b3da0bac267 saved only 58 and 57 of 70 copies. The new build saved all 70 every time. Design had already saved all 70 copies when it finished drawing them; saving by hand afterwards took another 7.5 seconds in FigCraft and 14.2 in OpenPencil, including our choices in the save window.\n\nFor export, we added the wait for the export window and the wait for the finished PNG. OpenPencil reported five missing or substituted font faces. FigCraft approximated some line styles and filters and didn’t draw two small glows outside the exported frame.";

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
          task: "Open a design with 9,704 layers",
          ms: [1599.2, 1581.8, 1614.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 70 objects",
          ms: [570.1, 552.9, 570.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Export one frame as a PNG, 2,592 x 3,486 pixels",
          ms: [1289.3, 1367.8, 1297.7],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "OpenPencil",
      tasks: [
        {
          task: "Open a design with 9,704 layers",
          ms: [12869.7, 12615.9, 12695.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 70 objects",
          ms: [4699.5, 4461.9, 4458.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export one frame as a PNG, 2,592 x 3,486 pixels",
          ms: [1997.5, 1997.5, 1974],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Design",
      tasks: [
        {
          task: "Open a design with 9,704 layers",
          ms: [8609.2, 8480.3, 8652.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 70 objects",
          ms: [21262.7, 22279.5, 21810.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Export one frame as a PNG, 2,592 x 3,486 pixels",
          ms: [1791.2, 1761.2, 1804],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const figmaPerformance = {
  summary,
  method,
  scope: "Median times for three jobs on one design · December 26, 2026",
  limits:
    "The results cover one design on a Mac. FigCraft and Agent-Native Design ran locally in Chrome, and OpenPencil ran as a Mac app. Figma’s grade covers viewing only.",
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
