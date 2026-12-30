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
      "Lucidchart wasn’t in this test. Its grade and draw.io’s in the table come from our December 30 test.",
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
  "draw.io was quicker to open and import a diagram, each in under half a second. Lucidchart was quicker to export the PDF. The December 30 seating chart test used different jobs.";
const macMethod =
  "We used the same made-up diagram with 80 shapes and 79 connectors in Chrome 159 on one M4 Mac with macOS 27.3.1. Both apps ran online, so the times include the connection. Each job ran three times and the middle time counts. Opening used a copy the app had never opened, in a freshly started Chrome, and the PDF export used a copy that was already open. Both imports went through the Mac’s file window. For Lucidchart, import is the wait for the import plus the wait from clicking Open document until the diagram was drawn. Importing a .drawio file favors draw.io because it’s the app’s own format. Lucidchart’s free plan makes older diagrams view-only, and it showed a shape-limit popup after our diagram had opened.";
const macLimits =
  "draw.io showed notices at the bottom of the window: “You’re using the new UI · Use Classic” and “Add draw.io to your AI assistant” on opening, and “Get desktop” on importing. They left by themselves, covered none of the diagram and blocked nothing, so we didn’t count them. The order of the grades depends on this choice. So does draw.io’s lead over Excalidraw on the Lucidchart alternatives page, 81.2 to 80.2 overall. Counting only these notices, Lucidchart would get an A (94.75) and draw.io a C (57.00). Counting them together with Lucidchart’s popup, both would get a B (Lucidchart 78.45, draw.io 76.40). Counting only the popup, Lucidchart would get a D (14.33) and draw.io a B (89.59). We wrote the rule to ignore hints before round 1, but drew the exact area left out for draw.io’s notices afterward, at 12:53. draw.io is just under an A. Timing its PDF to when the file was created would give it an A (97.2), and we kept the rule written before the rounds. Leaving out one round at a time gave 22.5 to 24.5 for Lucidchart and 87.0 to 93.7 for draw.io. Ending Lucidchart’s times when its labels first appear, not when it draws them again, gives it 24.97 and the same letters. draw.io’s side panels, outside the timed area, filled in by about 0.5 seconds. Counting the whole window, Lucidchart would get a D (18.34) and draw.io a B (89.59).";
const macScope = "December 30, 2026 · Mac";
export const lucidchartPerformance = {
  summary: macSummary,
  method: macMethod,
  limits: macLimits,
  scope: macScope,
  evidence: "How we timed it, and every run",
};
export const lucidchartMacTrial: Trial = {
  summary: macSummary,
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
        { task: "Open the diagram", ms: [2870, 3687, 2603], rounds: [1, 2, 3] },
        {
          task: "Import a .drawio file",
          ms: [5384, 7589, 6852],
          rounds: [1, 2, 3],
        },
        { task: "Export a PDF", ms: [3208, 2068, 2786], rounds: [1, 2, 3] },
      ],
    },
    {
      app: "draw.io",
      tasks: [
        { task: "Open the diagram", ms: [395, 421, 401], rounds: [1, 2, 3] },
        {
          task: "Import a .drawio file",
          ms: [384, 412, 400],
          rounds: [1, 2, 3],
        },
        { task: "Export a PDF", ms: [4312, 4013, 3220], rounds: [1, 2, 3] },
      ],
    },
  ],
};
