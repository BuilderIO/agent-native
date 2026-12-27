import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**FigCraft felt noticeably quicker on a large design**, especially when opening a heavy file or duplicating dozens of objects at once. OpenPencil took longer to open, and Agent-Native Design (which we make) paused longest while duplicating.\n\n**Exporting a large PNG felt quick in all three**, with little between them. Agent-Native Design saves changes as it draws, while FigCraft and OpenPencil save when you do.";
const method =
  "On Dec 26, 2026, we ran FigCraft 0.20.0 and Agent-Native Design (a1d352b14d74) locally in Chrome 159 and OpenPencil 0.18.0 as a Mac app. All three ran offline on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We added the browser component Design needs for PNG export separately. The times don’t include loading the web app.\n\nThis was one design with 9,704 layers and 36 pictures. Small files may feel much closer. We used the middle of three times for each job and allowed a tenth of a second per job. Figma wasn’t in this test.\n\nOpening ran from handing over the file until all 70 visible objects could be seen. We included the wait for Fit in Design, closing the import report in FigCraft and hiding the panels in OpenPencil. Pictures of FigCraft came up to 0.84 seconds apart during opening. Counting the earliest possible finish left all three grades unchanged.\n\nFor copying, we removed five hidden objects and unlocked the rest first. We timed Cmd+D until the copies were drawn and usable, then checked the saved files. Design moved the view, leaving some copies off screen. When we reopened the board at 2% zoom, some objects looked blank until we selected all 140. In two earlier local tests, Design build 7b3da0bac267 saved only 58 and 57 of 70 copies. The new build saved all 70 every time. Design had already saved all 70 copies when it finished drawing them; saving by hand afterwards took another 7.5 seconds in FigCraft and 14.2 in OpenPencil, including our choices in the save window.\n\nFor export, we added the wait for the export window and the wait for the finished PNG. OpenPencil reported five missing or substituted font faces. FigCraft approximated some line styles and filters and didn’t draw two small glows outside the exported frame.";

export const figmaTrial: Trial = {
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
    "We tested one design on a Mac. FigCraft and Agent-Native Design ran locally in Chrome, and OpenPencil ran as a Mac app. We didn’t time Figma.",
  evidence: "How we timed it, and every run",
};
