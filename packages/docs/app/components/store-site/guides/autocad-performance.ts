import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "CADCraft was faster than AutoCAD at all four jobs we counted on a heavy drawing with 300,000 lines and shapes. The one you’d really feel is moving the whole drawing: about two seconds in CADCraft, about eleven in AutoCAD. Zooming out and making a PDF took AutoCAD about a second longer each, and opening the file took about a second in both.";
const method =
  "We timed both apps on the same MacBook Pro (M5 Pro, 48 GB of memory, macOS 27.2) on December 25, 2026: AutoCAD 2027 (26.0.119.246, trial version) and CADCraft 0.21.0 in a test version of Chrome with an empty profile. The drawing is a 28.8 MB DXF file with 300,000 lines, circles, arcs and closed frames on six layers, made by our own script. Each app did every job three times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. A separate reader checked the pictures without seeing the times and confirmed where our timer stopped. Opening runs from pressing Open in the file window until the whole drawing has finished appearing. Zooming out runs from one click on the zoom-to-everything command until the picture has finished changing. For moving, we add up the waits after each input: select all, choose Move, click a start point and click the target. The PDF shows the moved drawing, and its time runs from the last click or Return until the file is completely written. We also saved the moved drawing as DXF. Both apps took well under a second, so that doesn’t count.";
const limits =
  "AutoCAD’s long wait when moving comes after you click the start point: about nine of its eleven seconds. Selecting everything took AutoCAD about half a second and CADCraft one second. We don’t know why the start point takes that long. We chose Move from AutoCAD’s menu, because its toolbar button showed a hint box over the drawing in our first practice. Opening that menu took under a thousandth of a second, and AutoCAD’s grade is the same without it. When you zoom out, AutoCAD glides to the new view, which takes most of its 1.2 seconds. CADCraft jumps there in one step. We left that setting as we found it. Even with no time counted for the glide, AutoCAD would still get a D. CADCraft didn’t show the whole drawing right after opening. It needed one more click to fit it on screen, and that click is counted. AutoCAD showed the whole drawing at once. CADCraft kept working between the steps of the move in round 2, for 1.9 seconds. Including those 1.9 seconds in round 2 would leave the median and both grades unchanged. Another program removed files on this Mac until 30 seconds before CADCraft’s round 2. Other programs’ load stayed inside our limit, so the round counts. Our own checks ran during part of opening in both apps, about 8% of the time in AutoCAD and 5% in CADCraft. Taken out, the grades are the same. No round was thrown out and neither app crashed in a counted round. The letters compare these two apps only. In all three AutoCAD rounds, the zoom test started with the unit one above the planned one in view, so its zoom start differed from the plan. We didn’t measure whether that changes the time. The window list was recorded only at the start of the test in each round, not throughout.";

export const autocadTrial: Trial = {
  fullGroup: true,
  untimedReviewNote:
    "AutoCAD’s speed grade comes from our comparison with CADCraft. We haven’t timed LibreCAD or QCAD.",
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
