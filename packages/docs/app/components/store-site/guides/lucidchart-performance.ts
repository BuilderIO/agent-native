import type { Trial } from "../store-fieldwork";

const summary =
  "**Excalidraw undid a move in less than half the time draw.io took** on a large seating chart. Excalidraw also opened the chart and moved the seats sooner, by less than a tenth of a second per chart.";
const method =
  "On December 30, 2026, we ran our own local copies of the full draw.io 33.0.9 web editor and Excalidraw 0.18.1 offline inside our test pages. We used headless Chrome 159.0.8154.113 on one M4 Mac mini with 10 CPU cores, 16 GB of memory and macOS 26.6.2. We alternated which editor went first. Each time shown is the middle of five round totals, each covering eight charts. We counted differences of up to 100 ms per chart as equal, so only Undo cost draw.io points.";
const limits =
  "On a chart with 3,240 seats, Excalidraw opened the chart about 73 ms sooner and moved all the seats about 53 ms sooner. Across the five rounds, eight-chart totals in seconds ranged from 2.38 to 2.44 for draw.io and 1.80 to 1.84 for Excalidraw on opening, 2.41 to 2.44 and 1.96 to 2.03 on moving, and 2.72 to 2.76 and 1.17 to 1.24 on Undo. We timed each action until the finished chart was on screen. We included any freeze longer than a second that began in the next two seconds. We selected the seats before timing the drag. Opening includes Chrome’s question about leaving an edited draw.io chart. We confirmed automatically, which took about 11 ms per prompt in a separate check and didn’t change the grade. Lucidchart wasn’t in this test. These results don’t cover the hosted services, the draw.io desktop app or diagrams with text and connectors.";
const note =
  "draw.io got a B, just short of an A. It scored 89.9, and an A starts at 90. Leaving out one round at a time gave scores from 89.79 to 90.15. That’s right on the line between B and A. Here draw.io competed only with Excalidraw, offline on eight seating charts with 3,240 seats each. Lucidchart wasn’t in this test. Excalidraw’s A reflects its performance against tldraw.";
const scope =
  "Median total for eight seating charts over five rounds · December 30, 2026";

export const lucidchartTrial: Trial = {
  graded: true,
  apart: true,
  metric: "Eight seating charts offline",
  fullGroup: true,
  timesOnly: ["Excalidraw", "Mermaid Live Editor"],
  gradeNotes: {
    "draw.io": note,
    Lucidchart:
      "Lucidchart wasn’t in this test. Its grade and draw.io’s in the table come from our December 27 test.",
  },
  translatedNotes: ["speed.drawioTimed"],
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawio-excalidraw/README.md",
  images: [],
  runs: [
    {
      app: "draw.io",
      tasks: [
        {
          task: "Open eight seating charts with 3,240 seats each",
          ms: [
            2376.5543671250052, 2407.94848237501, 2423.6394745782018,
            2436.722588796869, 2400.1531885468867,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Move all 3,240 seats on each chart",
          ms: [
            2411.906311468745, 2433.320627874986, 2417.944622968673,
            2421.7927011249794, 2438.938001031289,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Undo the move on each chart",
          ms: [
            2761.3528114531364, 2721.1037607030594, 2763.240705015487,
            2735.5139560312527, 2754.9397246562876,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
      ],
    },
    {
      app: "Excalidraw",
      tasks: [
        {
          task: "Open eight seating charts with 3,240 seats each",
          ms: [
            1842.7484335312683, 1820.461743109452, 1797.9040155312396,
            1799.28068743748, 1824.2937051406188,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Move all 3,240 seats on each chart",
          ms: [
            1995.2160399843779, 2009.8648114374955, 1967.3061679374077,
            1962.0111395937565, 2028.0860430313041,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Undo the move on each chart",
          ms: [
            1220.0344550156133, 1243.6282313904958, 1191.4161044062348,
            1172.37063665624, 1201.9867275937577,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
      ],
    },
  ],
};

const macSummary =
  "Lucidchart exported a PDF faster. draw.io opened and imported the diagram faster. In this test Lucidchart earned a D and draw.io a C. The December 26 seating chart test used different jobs.";
const macMethod =
  "We used the same made-up diagram with 80 shapes and 79 connectors in Chrome on one M4 Mac. Both apps ran online and the times include the connection. We didn’t record how busy the Mac was with other programs during this test. Importing a .drawio file favors draw.io because it’s the app’s own format. We used its standard file input with the browser’s newer picker disabled. For Lucidchart we added the wait for import to the wait from clicking Open document until the diagram appeared, excluding the gap before that click. The free plan made our original diagram view-only after we had more than three documents.";
const macLimits =
  "We timed draw.io imports again after the original clock stopped before the drawing settled. We repeated one missed PDF menu click. The free plan’s limit prevented two more Lucidchart PDF runs, so it has five. We kept all seven draw.io PDF rounds, which took either 3 to 4 seconds or 9 to 11 seconds. We couldn’t establish why. At 74.86, draw.io was 0.14 points below a B. Leaving out one round at a time gave 71.9 to 83.3 for draw.io and 20.0 to 22.6 for Lucidchart, always a D.";
const macScope = "December 27, 2026 · Mac";
export const lucidchartPerformance = {
  summary: macSummary,
  method: macMethod,
  limits: macLimits,
  scope: macScope,
  evidence: "How we timed it, and every run",
};
export const lucidchartMacTrial: Trial = {
  summary: macSummary,
  extendedTasks: ["Export a PDF"],
  gradeNotes: {
    Lucidchart:
      "Lucidchart took over 20 times as long to import a diagram in draw.io’s own format. For a PDF of the same diagram, Lucidchart took less than half as long as draw.io.",
    "draw.io":
      "At 74.86, draw.io just missed a B. Opening and importing the diagram each took under half a second, but the slowest PDF export took more than three times as long as the fastest.",
  },
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Opening, importing and exporting a diagram on a Mac",
  scope: macScope,
  method: macMethod + " " + macLimits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/lucidchart-mac/README.md",
  images: [],
  runs: [
    {
      app: "Lucidchart",
      tasks: [
        { task: "Open the diagram", ms: [2259, 2196, 2190], rounds: [1, 2, 3] },
        {
          task: "Import a .drawio file",
          ms: [7806, 6904, 7406],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a PDF",
          ms: [3391, 2600, 3630, 3701, 4426],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "draw.io",
      tasks: [
        { task: "Open the diagram", ms: [349, 355, 354], rounds: [1, 2, 3] },
        {
          task: "Import a .drawio file",
          ms: [313, 328, 86],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a PDF",
          ms: [10560, 8891, 11130, 3332, 3325, 4142, 10769],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    },
  ],
};
