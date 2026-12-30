import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**LibreCAD moved a large drawing soonest, while CADCraft opened it and made the PDF sooner.** QCAD Community took longest to open it and to make the PDF.";
const method =
  "On December 28, 2026 we timed all four apps on one MacBook Pro (M5 Pro, 48 GB of memory, macOS 27.2): AutoCAD 2027 (26.0.119.246, trial version), CADCraft 0.21.0 in Chrome with an empty profile, LibreCAD 2.2.1.7 and QCAD Community 3.33.1 (its maker’s download with the trial add-ons removed). The drawing is a 28.8 MB DXF file with 300,000 lines, circles, arcs and closed frames on six layers, made by our own script. Each app did every job three times and the middle time counts. Each app gets a tenth of a second per job without a deduction. The clock runs from the last click or Return until the result is complete and readable on screen and any menu or dialog has closed, or, for the PDF, until the file stops growing. We don’t count scroll bars fading, blinking cursors, pop-up hints or changes too faint to see.\n\nOpening runs from pressing Return in the file window until the whole drawing appears. LibreCAD needed one more click to fit it on screen, and that click is counted. For moving, we add up the waits after each step: select everything, choose Move, click a start point, click the target and, in LibreCAD and QCAD, confirm. The move is smaller than a screen pixel, so QCAD’s last step ends when its dialog has closed. The PDF is one A3 page showing the whole drawing. Zooming out took under a second in every app, so it doesn’t count.";
const limits =
  "Most of AutoCAD’s wait when moving comes after the start point is clicked, about eight seconds, while it redraws the drawing band by band. We typed AutoCAD’s commands and turned off its typing box, object snaps and hover tips. LibreCAD, QCAD and CADCraft took turns going first. AutoCAD ran afterwards, alternating with CADCraft, whose times stayed within 15% of its earlier ones. One QCAD move was confirmed before its window had closed, so we replaced it with an extra round. Other programs kept the Mac busy during one CADCraft PDF and that extra QCAD round. The results cover one large drawing on a Mac. Not graded: earlier tests of moving all 300,000 objects. On a Mac on December 27, LibreCAD took 1.83 seconds and CADCraft’s web edition 2.52. On a Linux computer on December 26, LibreCAD took 4.43 seconds and CADCraft 7.02. The four-app test, which times selecting and moving together, replaced them. We didn’t record why.";

export const autocadTrial: Trial = {
  platform: "mac",
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/autocad-cadcraft/README.md",
  images: [],
  runs: [
    {
      app: "AutoCAD",
      tasks: [
        {
          task: "Open a drawing with 300,000 objects (28.8 MB DXF)",
          ms: [1239, 1256, 1241],
          rounds: [1, 2, 3],
        },
        {
          task: "Zoom out to all 300,000 objects",
          ms: [809, 809, 819],
          rounds: [1, 2, 3],
        },
        {
          task: "Select and move all 300,000 objects",
          ms: [9915.6, 9757.9, 10355.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the whole drawing as an A3 PDF",
          ms: [1722, 1664, 1695],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "CADCraft",
      tasks: [
        {
          task: "Open a drawing with 300,000 objects (28.8 MB DXF)",
          ms: [1179.3, 1194.8, 1184.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Zoom out to all 300,000 objects",
          ms: [133.5, 127.5, 137.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Select and move all 300,000 objects",
          ms: [2381.1, 2496.4, 2484.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the whole drawing as an A3 PDF",
          ms: [487.6, 504.2, 503.1],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LibreCAD",
      tasks: [
        {
          task: "Open a drawing with 300,000 objects (28.8 MB DXF)",
          ms: [1482.8, 1496.9, 1432.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Zoom out to all 300,000 objects",
          ms: [248.8, 232.6, 246.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Select and move all 300,000 objects",
          ms: [1593.8, 1559.6, 1549.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the whole drawing as an A3 PDF",
          ms: [1345.6, 1329.9, 1328.3],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "QCAD Community",
      tasks: [
        {
          task: "Open a drawing with 300,000 objects (28.8 MB DXF)",
          ms: [3390.7, 3623.3, 3433.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Zoom out to all 300,000 objects",
          ms: [828.4, 838.1, 828.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Select and move all 300,000 objects",
          ms: [5559.1, 5434.3, 5668.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the whole drawing as an A3 PDF",
          ms: [6007.4, 6188.0, 6034.9],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const autocadPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for four jobs in one drawing with 300,000 objects, three rounds each · December 28, 2026",
  evidence: "How we timed it, and every run",
  shortLabels: {
    "Open a drawing with 300,000 objects (28.8 MB DXF)":
      "Open a drawing with 300,000 objects",
  },
};
