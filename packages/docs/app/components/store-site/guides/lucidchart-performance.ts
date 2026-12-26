import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "Excalidraw was quicker on all three jobs. On a chart with 3,240 seats, opening took about 31 ms less and moving all the seats took about 49 ms less. Undo was the difference you’d most likely notice. It took about 0.17 seconds per chart in Excalidraw and 0.37 seconds in draw.io. Two Excalidraw undos in round one took about 0.4 seconds each. We kept both.";
const method =
  "On December 26, 2026, we ran our own local copies of the full draw.io 33.0.9 web editor and Excalidraw 0.18.1 offline inside our test pages. We used headless Chrome 159.0.8154.113 on one M4 Mac mini with 10 CPU cores, 16 GB of memory and macOS 26.6.2. We alternated which editor went first. Each time shown is the middle of three round totals, each covering eight charts. We counted differences of up to 100 ms per chart as equal, so only Undo cost draw.io points.";
const limits =
  "We timed each action until the finished chart appeared and the page responded again. We selected the seats before timing the drag. Opening includes Chrome’s question about leaving an edited draw.io chart. We confirmed automatically, which took about 11 ms per prompt in a separate check and didn’t change the grade. Lucidchart wasn’t in this test. These results don’t cover the hosted services, the draw.io desktop app or diagrams with text and connectors.";
const note =
  "draw.io barely earned an A. Without round one it would get a B. Leaving out one round at a time gave scores from 89.9 to 93.0. We graded draw.io against Excalidraw on eight seating charts with 3,240 seats each. Both editors ran locally and offline. Lucidchart wasn’t in this test. Excalidraw’s A comes from the separate test with tldraw.";
const scope =
  "Median total for eight seating charts over three rounds · December 26, 2026";

export const lucidchartTrial: Trial = {
  fullGroup: true,
  timesOnly: ["Excalidraw"],
  gradeNotes: { "draw.io": note },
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
