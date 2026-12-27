import type { Trial } from "../store-fieldwork";

const summary =
  "Excalidraw was quicker on all three jobs. **Undo made the biggest difference** when we rearranged a large seating chart. It took about 0.17 seconds per chart in Excalidraw and 0.37 seconds in draw.io.";
const method =
  "On December 26, 2026, we ran our own local copies of the full draw.io 33.0.9 web editor and Excalidraw 0.18.1 offline inside our test pages. We used headless Chrome 159.0.8154.113 on one M4 Mac mini with 10 CPU cores, 16 GB of memory and macOS 26.6.2. We alternated which editor went first. Each time shown is the middle of three round totals, each covering eight charts. We counted differences of up to 100 ms per chart as equal, so only Undo cost draw.io points.";
const limits =
  "On a chart with 3,240 seats, Excalidraw opened the chart about 31 ms sooner and moved all the seats about 49 ms sooner. Two Excalidraw undos in round one took about 0.4 seconds each. We kept both. We timed each action until the finished chart appeared and the page responded again. We selected the seats before timing the drag. Opening includes Chrome’s question about leaving an edited draw.io chart. We confirmed automatically, which took about 11 ms per prompt in a separate check and didn’t change the grade. Lucidchart wasn’t in this test. These results don’t cover the hosted services, the draw.io desktop app or diagrams with text and connectors.";
const note =
  "draw.io barely earned an A. Without round one it would get a B. Leaving out one round at a time gave scores from 89.9 to 93.0. We graded draw.io against Excalidraw on eight seating charts with 3,240 seats each. Both editors ran locally and offline. Lucidchart wasn’t in this test. Excalidraw’s A comes from the separate test with tldraw.";
const scope =
  "Median total for eight seating charts over three rounds · December 26, 2026";

export const lucidchartTrial: Trial = {
  graded: true,
  apart: true,
  metric: "Eight seating charts offline",
  fullGroup: true,
  timesOnly: ["Excalidraw", "Mermaid Live Editor"],
  gradeNotes: {
    "draw.io": note,
    Lucidchart:
      "We timed Lucidchart against draw.io in Chrome. The draw.io grade in the table comes from a separate test against Excalidraw.",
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
          ms: [2569.6906866093777, 2519.954324265622, 2529.2085518124513],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Move all 3,240 seats on each chart",
          ms: [2487.1863701562397, 2573.6324688124005, 2668.6408672499238],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Undo the move on each chart",
          ms: [2990.9731025937363, 2969.5618408594164, 2955.7814229218056],
          rounds: [1, 2, 3],
          actions: 8,
        },
      ],
    },
    {
      app: "Excalidraw",
      tasks: [
        {
          task: "Open eight seating charts with 3,240 seats each",
          ms: [2004.2926026093792, 2280.3054443906876, 2310.5989863907453],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Move all 3,240 seats on each chart",
          ms: [2174.4510264375003, 2197.6415215468733, 2185.2669297656394],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Undo the move on each chart",
          ms: [1810.5771455781287, 1338.9685957812471, 1365.7320313436212],
          rounds: [1, 2, 3],
          actions: 8,
        },
      ],
    },
  ],
};

export const lucidchartPerformance = {
  summary,
  method,
  limits,
  scope,
  shortLabels: {
    "Open eight seating charts with 3,240 seats each": "Open charts",
    "Move all 3,240 seats on each chart": "Move seats",
    "Undo the move on each chart": "Undo moves",
  },
  evidence: "How we timed it, and every run",
};

const macSummary =
  "Lucidchart exported a PDF faster. draw.io opened and imported the diagram faster. In this test Lucidchart earned a D and draw.io a C. The December 26 seating chart test used different jobs.";
export const lucidchartMacTrial: Trial = {
  summary: macSummary,
  extendedTasks: ["Export a PDF"],
  gradeNotes: {
    Lucidchart:
      "Lucidchart took 7.4 seconds to import an 80-shape diagram and draw.io 0.3. Lucidchart exported a PDF faster, in 3.6 seconds against 8.9.",
    "draw.io":
      "Close call. At 74.86, draw.io was just below a B. It opened and imported the diagram in under half a second, but its PDF exports varied from 3.3 to 11.1 seconds.",
  },
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Opening, importing and exporting a diagram on a Mac",
  scope: "December 27, 2026 · Mac",
  method:
    "We used the same made-up diagram with 80 shapes and 79 connectors in Chrome on one M4 Mac. Both apps ran online and the times include the connection. We didn’t record how busy the Mac was with other programs during this test. Importing a .drawio file favors draw.io because it’s the app’s own format. We used its standard file input with the browser’s newer picker disabled. For Lucidchart we added the wait for import to the wait from clicking Open document until the diagram appeared, excluding the gap before that click. The free plan made our original diagram view-only after we had more than three documents. We timed draw.io imports again after the original clock stopped before the drawing settled. We repeated one missed PDF menu click. The free plan’s limit prevented two more Lucidchart PDF runs, so it has five. We kept all seven draw.io PDF rounds, which took either 3 to 4 seconds or 9 to 11 seconds. We couldn’t establish why. At 74.86, draw.io was 0.14 points below a B. Leaving out one round at a time gave 71.9 to 83.3 for draw.io and 20.0 to 22.6 for Lucidchart, always a D.",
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
