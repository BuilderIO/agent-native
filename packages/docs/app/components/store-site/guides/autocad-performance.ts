import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**CADCraft saved the most time when we moved a whole drawing.** For a large plan like ours, that meant waiting about two seconds instead of eleven in AutoCAD.\n\nCADCraft also zoomed out and made a PDF sooner. It opened the file slightly faster too, but both apps were quick enough that you’d barely notice.";
const method =
  "We timed both apps on the same MacBook Pro (M5 Pro, 48 GB of memory, macOS 27.2) on December 25, 2026: AutoCAD 2027 (26.0.119.246, trial version) and CADCraft 0.21.0 in a test version of Chrome with an empty profile. The drawing is a 28.8 MB DXF file with 300,000 lines, circles, arcs and closed frames on six layers, made by our own script. Each app did every job three times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. A separate reader checked the pictures without seeing the times and confirmed where our timer stopped. Opening runs from pressing Open in the file window until the whole drawing has finished appearing. Zooming out runs from one click on the zoom-to-everything command until the picture has finished changing. For moving, we add up the waits after each input: select all, choose Move, click a start point and click the target. The PDF shows the moved drawing, and its time runs from the last click or Return until the file is completely written. We also saved the moved drawing as DXF. Both apps took well under a second, so that doesn’t count.";
const limits =
  "AutoCAD’s long wait when moving comes after you click the start point: about nine of its eleven seconds. Selecting everything took AutoCAD about half a second and CADCraft one second. We don’t know why the start point takes that long. We chose Move from AutoCAD’s menu, because its toolbar button showed a hint box over the drawing in our first practice. Opening that menu took under a thousandth of a second, and AutoCAD’s grade is the same without it. When you zoom out, AutoCAD glides to the new view, which takes most of its 1.2 seconds. CADCraft jumps there in one step. We left that setting as we found it. Even with no time counted for the glide, AutoCAD would still get a D. CADCraft didn’t show the whole drawing right after opening. It needed one more click to fit it on screen, and that click is counted. AutoCAD showed the whole drawing at once. CADCraft kept working between the steps of the move in round 2, for 1.9 seconds. Including those 1.9 seconds in round 2 would leave the median and both grades unchanged. Another program removed files on this Mac until 30 seconds before CADCraft’s round 2. Other programs’ load stayed inside our limit, so the round counts. Our own checks ran during part of opening in both apps, about 8% of the time in AutoCAD and 5% in CADCraft. Taken out, the grades are the same. No round was thrown out and neither app crashed in a counted round. The letters compare these two apps only. In all three AutoCAD rounds, the zoom test started zoomed in on the part of the drawing just above the one we planned. We didn’t measure whether that changes the time. The window list was recorded only at the start of the test in each round, not throughout.";

const linuxNote =
  "CADCraft gets a B here and an A on its own page. We tested CADCraft on Linux in Chrome for Testing against LibreCAD and QCAD Community. On the Mac we tested it against AutoCAD, so the two grades aren’t comparable.";

const linuxSummary =
  "CADCraft was quickest to open a large drawing and fit it on screen. **LibreCAD was quickest to move the whole plan.**\n\nThat matters if you often reposition large drawings. The move took about four seconds in LibreCAD, seven in CADCraft and nearly two minutes in QCAD Community.";
const linuxMethod =
  "On December 26, 2026, we ran each job three times on one Ubuntu 24.04 cloud computer with 16 virtual CPUs and an NVIDIA L4. We built LibreCAD 2.2.1.7 and QCAD Community 3.33.1 from their makers’ public code. Both used Qt 5.15.13. We used the same 28.8 MB DXF with 300,000 objects on six layers. We timed opening until the whole drawing appeared, including LibreCAD’s extra Zoom Auto command. We added up four waits to fit the drawing from close-ups. For the move we added the waits to select everything, choose Move, enter the start and end points and confirm, including opening LibreCAD’s menu. We moved everything 420 units right and 297 up. We timed the last visible change after each command. We ran CADCraft 0.21.0 in Chrome for Testing 159.0.8154.112 on the same Linux machine. QCAD and CADCraft showed the whole drawing on opening.";
const linuxLimits =
  "All three rounds counted. This measures one large drawing.";

export const autocadTrial: Trial = {
  platform: "mac",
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
          ms: [1250.452917, 1220.716083, 1201.227208],
          rounds: [1, 2, 3],
        },
        {
          task: "Zoom out to all 300,000 objects",
          ms: [1163.689708, 1159.040542, 1152.070208],
          rounds: [1, 2, 3],
        },
        {
          task: "Select and move all 300,000 objects",
          ms: [11053.244292, 10438.421833, 11475.34025],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the whole drawing as an A3 PDF",
          ms: [1578.532417, 1663.005083, 1620.829542],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "CADCraft",
      tasks: [
        {
          task: "Open a drawing with 300,000 objects (28.8 MB DXF)",
          ms: [970.984083, 1024.789125, 962.304583],
          rounds: [1, 2, 3],
        },
        {
          task: "Zoom out to all 300,000 objects",
          ms: [116.302917, 120.971833, 113.103],
          rounds: [1, 2, 3],
        },
        {
          task: "Select and move all 300,000 objects",
          ms: [1928.446333, 2114.409208, 1972.299792],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the whole drawing as an A3 PDF",
          ms: [441.225292, 476.678875, 470.585208],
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
    "Median times for four jobs in one drawing with 300,000 objects, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
  shortLabels: {
    "Open a drawing with 300,000 objects (28.8 MB DXF)":
      "Open a drawing with 300,000 objects",
  },
};

const open = "Open the whole 300,000-object drawing";
const fit = "Fit the drawing on screen four times";
const move = "Move all 300,000 objects";

export const linuxCadTrial: Trial = {
  platform: "linux",
  graded: true,
  apart: true,
  gradeNotes: { CADCraft: linuxNote },
  summary: linuxSummary,
  method: linuxMethod + " " + linuxLimits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/librecad-qcad/README.md",
  images: [],
  runs: [
    {
      app: "LibreCAD",
      tasks: [
        {
          task: open,
          ms: [4942.715423, 5023.487688, 4929.171833],
          rounds: [1, 2, 3],
        },
        {
          task: fit,
          ms: [3989.327852, 4166.920727, 3937.82396],
          rounds: [1, 2, 3],
          actions: 4,
        },
        {
          task: move,
          ms: [4431.681916, 4716.687775, 4362.254382],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "CADCraft",
      tasks: [
        {
          task: open,
          ms: [3426.352301, 3453.178388, 3425.957592],
          rounds: [1, 2, 3],
        },
        {
          task: fit,
          ms: [1615.899111, 1566.309743, 1558.039777],
          rounds: [1, 2, 3],
          actions: 4,
        },
        {
          task: move,
          ms: [7067.834033, 7020.242051, 6964.174625],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "QCAD Community",
      tasks: [
        {
          task: open,
          ms: [25789.786973, 25564.115663, 26226.223457],
          rounds: [1, 2, 3],
        },
        {
          task: fit,
          ms: [2130.804068, 2103.287771, 2078.403157],
          rounds: [1, 2, 3],
          actions: 4,
        },
        {
          task: move,
          ms: [116778.522052, 112981.555591, 115825.311855],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const linuxCadPerformance = {
  summary: linuxSummary,
  scope:
    "Median times for three jobs in one drawing with 300,000 objects, three rounds each · December 26, 2026",
  method: linuxMethod,
  limits: linuxLimits,
  evidence: "How we timed it, and every run",
  shortLabels: {
    [open]: "Open the drawing",
    [fit]: "Fit on screen four times",
    [move]: "Move everything",
  },
};
